package com.artschool.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "arabic_translations")
public class ArabicTranslation {
    @Id
    @Column(length = 64)
    private String fingerprint;

    @Column(columnDefinition = "text", nullable = false)
    private String translated;

    protected ArabicTranslation() {}

    public ArabicTranslation(String fingerprint, String translated) {
        this.fingerprint = fingerprint;
        this.translated = translated;
    }

    public String getFingerprint() { return fingerprint; }
    public String getTranslated() { return translated; }
}