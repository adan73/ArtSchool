package com.artschool.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "uploaded_photos")
public class UploadedPhoto {
    @Id
    private String url;
    private byte[] data;

    protected UploadedPhoto() {}

    public UploadedPhoto(String url, byte[] data) {
        this.url = url;
        this.data = data;
    }

    public byte[] getData() { return data; }
}
