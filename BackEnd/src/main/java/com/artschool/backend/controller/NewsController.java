
package com.artschool.backend.controller;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.News;
import com.artschool.backend.model.NewsImage;
import com.artschool.backend.repository.NewsRepository;

import jakarta.transaction.Transactional;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.*;
import java.util.*;

@RestController
@RequestMapping("/api/news")
@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
public class NewsController {

    private final NewsRepository newsRepository;

    private final Path uploadDirectory =
        Paths.get("uploads", "news")
             .toAbsolutePath()
             .normalize();

    public NewsController(NewsRepository newsRepository) {
        this.newsRepository = newsRepository;
    }

    @GetMapping
    public List<News> getAllNews() {
        return newsRepository.findAll();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public News createNews(
        @RequestParam String title,
        @RequestParam String details,
        @RequestParam(
            value = "images",
            required = false
        ) List<MultipartFile> images
    ) {
        validate(title, details);

        News news = new News();
        news.setTitle(title.trim());
        news.setDetails(details.trim());

        addUploadedImages(news, images);

        return newsRepository.save(news);
    }

    @PutMapping(
        value = "/{id}",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public News updateNews(
        @PathVariable Long id,
        @RequestParam String title,
        @RequestParam String details,
        @RequestParam(
            value = "existingImages",
            required = false
        ) List<String> existingImages,
        @RequestParam(
            value = "images",
            required = false
        ) List<MultipartFile> images
    ) {
        News news = newsRepository.findById(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "News not found"
                )
            );

        validate(title, details);

        news.setTitle(title.trim());
        news.setDetails(details.trim());

        news.markUpdated();

        Set<String> retained = new HashSet<>(
            existingImages == null
                ? List.of()
                : existingImages
        );

        // Remove images unchecked in the edit form.
        for (NewsImage image :
                new ArrayList<>(news.getImages())) {
            if (!retained.contains(image.getImageUrl())) {
                news.removeImage(image);
            }
        }

        // Preserve selected existing images in their chosen order.
        int order = 0;

        if (existingImages != null) {
            for (String url : existingImages) {
                for (NewsImage image : news.getImages()) {
                    if (image.getImageUrl().equals(url)) {
                        image.setImageOrder(order++);
                        break;
                    }
                }
            }
        }

        addUploadedImages(news, images, order);

        return newsRepository.save(news);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> deleteNews(
        @PathVariable Long id
    ) {
        News news = newsRepository.findById(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "News not found"
                )
            );

        newsRepository.delete(news);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<Resource> getImage(
        @PathVariable String filename
    ) {
        try {
            Path file = uploadDirectory
                .resolve(filename)
                .normalize();

            if (!file.getParent().equals(uploadDirectory)) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid filename"
                );
            }

            Resource resource =
                new UrlResource(file.toUri());

            if (!resource.exists() ||
                !resource.isReadable()) {
                throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Image not found"
                );
            }

            MediaType type = MediaTypeFactory
                .getMediaType(resource)
                .orElse(MediaType.APPLICATION_OCTET_STREAM);

            return ResponseEntity.ok()
                .contentType(type)
                .body(resource);

        } catch (IOException e) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not load image",
                e
            );
        }
    }

    private void validate(String title, String details) {
        if (title == null || title.isBlank() ||
            details == null || details.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Title and details are required"
            );
        }

        if (title.length() > 255) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Title is too long"
            );
        }
    }

    private void addUploadedImages(
        News news,
        List<MultipartFile> files
    ) {
        addUploadedImages(
            news,
            files,
            news.getImages().size()
        );
    }

    private void addUploadedImages(
        News news,
        List<MultipartFile> files,
        int startingOrder
    ) {
        if (files == null) return;

        int order = startingOrder;

        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) {
                continue;
            }

            String contentType = file.getContentType();
            String extension;

            if ("image/jpeg".equals(contentType)) {
                extension = ".jpg";
            } else if ("image/png".equals(contentType)) {
                extension = ".png";
            } else if ("image/webp".equals(contentType)) {
                extension = ".webp";
            } else if ("image/gif".equals(contentType)) {
                extension = ".gif";
            } else {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported image format"
                );
            }

            if (file.getSize() > 10 * 1024 * 1024) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Each photo must be 10 MB or smaller"
                );
            }

            try {
                Files.createDirectories(uploadDirectory);

                String filename =
                    UUID.randomUUID() + extension;

                Path destination =
                    uploadDirectory.resolve(filename);

                Files.copy(
                    file.getInputStream(),
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
                );

                NewsImage image = new NewsImage();

                image.setImageUrl(
                    "/api/news/images/" + filename
                );
                image.setImageOrder(order++);

                news.addImage(image);

            } catch (IOException e) {
                throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Could not upload photo",
                    e
                );
            }
        }
    }
}
