package com.artschool.backend.service;

import com.artschool.backend.model.UploadedPhoto;
import jakarta.persistence.EntityManager;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.*;
import java.util.*;

@Service
public class PhotoStore implements ApplicationRunner {
    private static final long LIMIT = 10L * 1024 * 1024;
    private final EntityManager entities;
    private final JdbcTemplate db;

    public PhotoStore(EntityManager entities, JdbcTemplate db) {
        this.entities = entities;
        this.db = db;
    }

    private static String extension(byte[] data) {
        if (data.length < 12) return "";
        if (data[0] == -1 && data[1] == -40 && data[2] == -1) return "jpg";
        if (data[0] == -119 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G') return "png";
        if (data[0] == 'G' && data[1] == 'I' && data[2] == 'F' && data[3] == '8') return "gif";
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') return "webp";
        return "";
    }

    @Transactional
    public String save(String section, MultipartFile file) {
        if (file.isEmpty() || file.getSize() > LIMIT)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an image up to 10 MB");
        try {
            byte[] data = file.getBytes();
            String ext = extension(data);
            if (ext.isEmpty() || (ext.equals("gif") && section.equals("student-artworks")))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or unsupported photo");
            String url = "/api/" + section + "/images/" + UUID.randomUUID() + "." + ext;
            entities.persist(new UploadedPhoto(url, data));
            return url;
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Cannot read photo", e);
        }
    }

    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> read(String section, String filename) {
        var photo = entities.find(UploadedPhoto.class, "/api/" + section + "/images/" + filename);
        if (photo == null) return ResponseEntity.notFound().build();
        byte[] bytes = photo.getData();
        String ext = extension(bytes);
        if (ext.isEmpty()) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType("image/" + (ext.equals("jpg") ? "jpeg" : ext)))
                .body(bytes);
    }

    // Copy only files referenced by this database. Never publish unrelated local files.
    @Override
    public void run(ApplicationArguments args) {
        importExisting(Path.of("uploads"));
    }

    void importExisting(Path root) {
        if (!Files.isDirectory(root)) return;
        var urls = db.queryForList("""
                select distinct links.url from (
                    select image_url as url from news_images
                    union all select image_url from events_images
                    union all select profile_image from artists
                    union all select art_image from artist_artworks
                    union all select image_url from student_artworks
                ) links left join uploaded_photos p on p.url=links.url
                where links.url like '/api/%/images/%' and p.url is null
                """, String.class);
        for (String url : urls) {
            if (!url.matches("/api/(Artists|events|news|student-artworks)/images/[a-zA-Z0-9._-]+")) continue;
            String[] parts = url.split("/");
            Path file = root.resolve(parts[2].toLowerCase(Locale.ROOT)).resolve(parts[4]);
            try {
                if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS) || Files.size(file) > LIMIT) continue;
                byte[] bytes = Files.readAllBytes(file);
                if (!extension(bytes).isEmpty())
                    db.update("insert into uploaded_photos(url,data) values (?,?)", url, bytes);
            } catch (org.springframework.dao.DuplicateKeyException concurrentImport) {
                // Another instance copied this file first.
            } catch (IOException e) {
                LoggerFactory.getLogger(PhotoStore.class).warn("Could not import photo {}", url);
            }
        }
    }
}
