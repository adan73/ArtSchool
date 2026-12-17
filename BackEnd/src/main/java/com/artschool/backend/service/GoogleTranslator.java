package com.artschool.backend.service;

import com.google.auth.oauth2.ServiceAccountCredentials;
import com.google.auth.oauth2.GoogleCredentials;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;

@Service
public class GoogleTranslator {
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private GoogleCredentials credentials;
    private URI endpoint;

    public GoogleTranslator(ObjectMapper json) { this.json = json; }

    public boolean enabled() {
        String file = System.getenv("GOOGLE_APPLICATION_CREDENTIALS");
        return file != null && !file.isBlank();
    }

    public List<String> translate(List<String> texts) throws Exception {
        if (credentials == null) {
            try (var file = Files.newInputStream(Path.of(System.getenv("GOOGLE_APPLICATION_CREDENTIALS")))) {
                var account = ServiceAccountCredentials.fromStream(file);
                endpoint = URI.create("https://translate.googleapis.com/v3/projects/"
                        + account.getProjectId() + "/locations/global:translateText");
                credentials = account.createScoped(List.of("https://www.googleapis.com/auth/cloud-translation"));
            }
        }
        credentials.refreshIfExpired();
        var request = HttpRequest.newBuilder(endpoint)
                .timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + credentials.getAccessToken().getTokenValue())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of(
                        "contents", texts, "mimeType", "text/plain",
                        "sourceLanguageCode", "en", "targetLanguageCode", "ar")))).build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200)
            throw new IllegalStateException("Google Translation HTTP " + response.statusCode());
        List<String> result = new ArrayList<>();
        for (var row : json.readTree(response.body()).path("translations")) {
            String value = row.path("translatedText").asString("");
            if (value.isBlank()) throw new IllegalStateException("Empty translation");
            result.add(value);
        }
        if (result.size() != texts.size()) throw new IllegalStateException("Incomplete translation");
        return result;
    }
}