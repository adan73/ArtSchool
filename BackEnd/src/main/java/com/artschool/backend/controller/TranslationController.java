package com.artschool.backend.controller;

import com.artschool.backend.service.PublicTranslations;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
public class TranslationController {
    private final PublicTranslations translations;
    public TranslationController(PublicTranslations translations) { this.translations = translations; }

    @GetMapping("/api/translations/ar")
    public ResponseEntity<Map<String,String>> arabic() {
        var data = translations.snapshot();
        return ResponseEntity.ok().cacheControl(CacheControl.noCache())
                .eTag("\"" + Integer.toHexString(data.hashCode()) + "\"").body(data);
    }
}