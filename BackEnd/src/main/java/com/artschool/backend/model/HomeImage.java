package com.artschool.backend.model;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
public class HomeImage {
    @Id
    private UUID id = UUID.randomUUID();
    private String mime;
    private byte[] data;

    protected HomeImage() {}

    public HomeImage(String mime, byte[] data) {
        this.mime = mime;
        this.data = data;
    }

    public UUID getId() { return id; }
    public String getMime() { return mime; }
    public byte[] getData() { return data; }
}