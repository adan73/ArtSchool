package com.artschool.backend.service;

import com.artschool.backend.controller.HomeController.Settings;
import com.artschool.backend.model.ArabicTranslation;
import com.artschool.backend.repository.TranslationRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.slf4j.*;
import tools.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
@EnableScheduling
public class PublicTranslations {
    private static final Logger log = LoggerFactory.getLogger(PublicTranslations.class);
    private final JdbcTemplate db;
    private final TranslationRepository cache;
    private final GoogleTranslator google;
    private final ObjectMapper mapper;
    private volatile Map<String,String> current = Map.of();
    private long retryAt;

    public PublicTranslations(JdbcTemplate db, TranslationRepository cache,
                              GoogleTranslator google, ObjectMapper mapper) {
        this.db = db;
        this.cache = cache;
        this.google = google;
        this.mapper = mapper;
    }

    public Map<String,String> snapshot() { return current; }

    // Only published fields. No arbitrary client text, registration records or user profiles.
    private Set<String> sources() {
        Set<String> texts = new LinkedHashSet<>();
        db.query("""
                select title, details from news
                union all select title, description from exhibitions
                union all select title, details from events
                union all select name, description from classes
                union all select specialization, bio from artists
                union all select art_name, description from artist_artworks
                union all select name, description from shop_products
                """, row -> {
            texts.add(row.getString(1));
            texts.add(row.getString(2));
        });
        for (String raw : db.queryForList("select content from home_settings where id=1", String.class)) {
            var home = mapper.readValue(raw, Settings.class);
            Collections.addAll(texts, home.heading(), home.description(), home.announcement(),
                    home.explore(), home.signup());
            if (home.slides() != null) for (var slide : home.slides())
                Collections.addAll(texts, slide.title(), slide.description(), slide.buttonText());
        }
        texts.removeIf(s -> s == null || s.isBlank() || s.chars().noneMatch(c ->
                c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z'));
        return texts;
    }

    @Scheduled(fixedDelayString = "${artschool.translation.interval:15000}", initialDelay = 3000)
    public void refresh() {
        if (!google.enabled()) return;
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            Map<String,String> pending = new LinkedHashMap<>();
            for (String source : sources())
                pending.put(HexFormat.of().formatHex(digest.digest(source.getBytes(StandardCharsets.UTF_8))), source);
            Map<String,String> ready = new HashMap<>();
            for (var saved : cache.findAllById(pending.keySet()))
                ready.put(pending.remove(saved.getFingerprint()), saved.getTranslated());
            current = Map.copyOf(ready);
            if (pending.isEmpty() || System.currentTimeMillis() < retryAt) return;

            // Bound each request. Large articles are split at Unicode code point boundaries.
            List<String> batch = new ArrayList<>();
            int size = 0;
            for (String source : pending.values()) {
                if (!batch.isEmpty() && (size + source.length() > 4800 || batch.size() >= 64)) break;
                batch.add(source);
                size += source.length();
            }
            List<String> result;
            if (size > 4800) {
                String article = batch.get(0);
                StringJoiner translated = new StringJoiner(" ");
                for (int start = 0; start < article.length();) {
                    int end = Math.min(start + 4800, article.length());
                    if (end < article.length()) {
                        int space = article.lastIndexOf(' ', end);
                        if (space > start + 2400) end = space;
                        if (Character.isLowSurrogate(article.charAt(end))) end--;
                    }
                    String part = article.substring(start, end).strip();
                    if (!part.isEmpty()) translated.add(google.translate(List.of(part)).get(0));
                    start = end;
                }
                result = List.of(translated.toString());
            } else result = google.translate(batch);
            List<ArabicTranslation> rows = new ArrayList<>();
            var ids = pending.keySet().iterator();
            for (int i = 0; i < batch.size(); i++) {
                rows.add(new ArabicTranslation(ids.next(), result.get(i)));
                ready.put(batch.get(i), result.get(i));
            }
            cache.saveAll(rows);
            current = Map.copyOf(ready);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (Exception ex) {
            retryAt = System.currentTimeMillis() + 300000;
            log.warn("Translation unavailable ({}). Check credentials, API access and database.",
                    ex instanceof IllegalStateException ? ex.getMessage() : ex.getClass().getSimpleName());
        }
    }
}