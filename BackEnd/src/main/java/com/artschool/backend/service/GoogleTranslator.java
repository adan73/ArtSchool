package com.artschool.backend.service;

import com.google.auth.oauth2.ServiceAccountCredentials;
import com.google.auth.oauth2.GoogleCredentials;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;

@Service
public class GoogleTranslator {
    // Only fixed diagnostics and HTTP status codes may reach the scheduler log.
    static final class TranslationFailure extends Exception {
        private TranslationFailure(String message) { super(message); }
    }

    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private static final Logger log = LoggerFactory.getLogger(GoogleTranslator.class);
    private static final String JSON_KEY = "GOOGLE_TRANSLATE_CREDENTIALS_JSON";
    private static final String FILE_KEY = "GOOGLE_APPLICATION_CREDENTIALS";
    private final GoogleCredentials credentials;
    private final URI endpoint;

    @Autowired
    public GoogleTranslator(ObjectMapper json) {
        this(json, System.getenv(JSON_KEY), System.getenv(FILE_KEY));
    }

    GoogleTranslator(ObjectMapper json, String inline, String file) {
        this.json = json;
        boolean useJson = inline != null && !inline.isBlank();
        GoogleCredentials scoped = null;
        URI target = null;
        if (!useJson && (file == null || file.isBlank())) {
            log.warn("Google Translation disabled. Set {} on Railway or {} to a local service account file. Cached translations remain available.", JSON_KEY, FILE_KEY);
        } else {
            try (var input = useJson
                    ? new ByteArrayInputStream(inline.getBytes(StandardCharsets.UTF_8))
                    : Files.newInputStream(Path.of(file))) {
                var account = ServiceAccountCredentials.fromStream(input);
                String project = account.getProjectId();
                if (project == null || !project.matches("[a-zA-Z0-9-]+")
                        || account.getClientEmail() == null || account.getClientEmail().isBlank()
                        || !URI.create("https://oauth2.googleapis.com/token").equals(account.getTokenServerUri())) {
                    throw new IllegalArgumentException();
                }
                target = URI.create("https://translate.googleapis.com/v3/projects/"
                        + project + "/locations/global:translateText");
                scoped = account.createScoped(List.of("https://www.googleapis.com/auth/cloud-translation"));
            } catch (Exception invalid) {
                // Parser and key errors can include credential values. Never log those exceptions.
                log.warn("Google Translation disabled. Check {} for a complete, valid Google service account JSON{}.",
                        useJson ? JSON_KEY : FILE_KEY, useJson ? " object" : " file at a readable path");
            }
        }
        credentials = scoped;
        endpoint = target;
    }

    public boolean enabled() {
        return credentials != null;
    }

    public List<String> translate(List<String> texts) throws Exception {
        if (!enabled()) throw new IllegalStateException("Translation is not configured");
        try {
            credentials.refreshIfExpired();
        } catch (java.io.IOException failure) {
            throw new TranslationFailure("Google authentication failed. Check service account key and connectivity.");
        }
        var request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + credentials.getAccessToken().getTokenValue())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of(
                        "contents", texts, "mimeType", "text/plain",
                        "sourceLanguageCode", "en", "targetLanguageCode", "ar")))).build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200)
            throw new TranslationFailure("Google Translation HTTP " + response.statusCode());
        List<String> result = new ArrayList<>();
        for (var row : json.readTree(response.body()).path("translations")) {
            String value = row.path("translatedText").asString("");
            if (value.isBlank()) throw new IllegalStateException("Empty translation");
            result.add(value);
        }
        if (result.size() != texts.size()) throw new IllegalStateException("Incomplete translation");
        return result;
    }
}