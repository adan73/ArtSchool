
package com.artschool.backend.controller;

import com.artschool.backend.service.PhotoStore;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.News;
import com.artschool.backend.model.NewsImage;
import com.artschool.backend.repository.NewsRepository;

import jakarta.transaction.Transactional;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/news")
@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
public class NewsController {

    private final NewsRepository newsRepository;

    private final PhotoStore photos;

    public NewsController(NewsRepository newsRepository, PhotoStore photos) {
        this.photos = photos;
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
    public ResponseEntity<byte[]> getImage(@PathVariable String filename) {
        return photos.read("news", filename);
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

            NewsImage image = new NewsImage();
            image.setImageUrl(photos.save("news", file));
            image.setImageOrder(order++);
            news.addImage(image);
        }
    }
}
