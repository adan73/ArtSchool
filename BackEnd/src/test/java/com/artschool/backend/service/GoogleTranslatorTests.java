package com.artschool.backend.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.security.KeyPairGenerator;
import java.util.Base64;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class GoogleTranslatorTests {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void missingAndMalformedCredentialsDisableOnlyGoogle() {
        assertFalse(new GoogleTranslator(json, null, null).enabled());
        assertFalse(new GoogleTranslator(json, "{invalid", null).enabled());
        assertFalse(new GoogleTranslator(json, " ", "missing-key.json").enabled());
    }

    @Test
    void inlineCredentialsTakePrecedenceAndLocalFilesStillWork(@TempDir Path dir) throws Exception {
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var key = generator.generateKeyPair().getPrivate().getEncoded();
        String pem = "-----BEGIN PRIVATE KEY-----\n"
                + Base64.getMimeEncoder().encodeToString(key) + "\n-----END PRIVATE KEY-----\n";
        String document = json.writeValueAsString(Map.of(
                "type", "service_account", "project_id", "studio-test",
                "client_id", "123456789", "client_email", "translator@example.invalid",
                "private_key_id", "test", "private_key", pem,
                "token_uri", "https://oauth2.googleapis.com/token"));
        Path file = Files.writeString(dir.resolve("key.json"), document);
        assertTrue(new GoogleTranslator(json, document, "missing-key.json").enabled());
        assertTrue(new GoogleTranslator(json, " ", file.toString()).enabled());
        assertFalse(new GoogleTranslator(json, "{}", file.toString()).enabled());
        assertFalse(new GoogleTranslator(json, document.replace("oauth2.googleapis.com", "example.invalid"), null).enabled());
    }
}
