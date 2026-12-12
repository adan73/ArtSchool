package com.artschool.backend.model;

import jakarta.persistence.*;

@Entity
public class HomeSettings {
    @Id
    private Long id = 1L;

    @Column(columnDefinition = "text")
    private String content;

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
}