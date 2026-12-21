
package com.artschool.backend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "news")
public class News {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String details;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void markUpdated() {
        updatedAt = LocalDateTime.now();
    }

    @OneToMany(
        mappedBy = "news",
        cascade = CascadeType.ALL,
        orphanRemoval = true
    )
    @OrderBy("imageOrder ASC")
    private List<NewsImage> images = new ArrayList<>();

    public News() {}

    @PrePersist
    public void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDetails() {
        return details;
    }

    public void setDetails(String details) {
        this.details = details;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public List<NewsImage> getImages() {
        return images;
    }

    public void addImage(NewsImage image) {
        image.setNews(this);
        images.add(image);
    }

    public void removeImage(NewsImage image) {
        images.remove(image);
        image.setNews(null);
    }
}
