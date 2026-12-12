
package com.artschool.backend.controller;

import com.artschool.backend.model.Exhibition;
import com.artschool.backend.model.User;
import com.artschool.backend.repository.ExhibitionRepository;
import com.artschool.backend.repository.UserRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.artschool.backend.model.StudentArtwork;
import com.artschool.backend.repository.StudentArtworkRepository;
@RestController
@RequestMapping("/api/exhibitions")
public class ExhibitionController {

    private final ExhibitionRepository exhibitions;
    private final UserRepository users;
    private final StudentArtworkRepository artworks;
    private final Path uploadDirectory =
            Paths.get("uploads", "exhibitions")
                    .toAbsolutePath()
                    .normalize();

  public ExhibitionController(
        ExhibitionRepository exhibitions,
        UserRepository users,
        StudentArtworkRepository artworks
) {
    this.exhibitions = exhibitions;
    this.users = users;
    this.artworks = artworks;
}

    public record ArtworkResponse(
            Long id,
            String studentName,
            String title,
            String imageUrl,
            Integer pdfPage
    ) {}

    public record ExhibitionResponse(
            Long id,
            Integer year,
            String title,
            String pdfUrl,
            Integer pageCount,
            List<ArtworkResponse> artworks
    ) {}

    private ExhibitionResponse toResponse(Exhibition exhibition) {

    List<ArtworkResponse> artworkResponses =
            artworks.findByExhibitionId(exhibition.getId())
                    .stream()
                    .map(artwork -> new ArtworkResponse(
                            artwork.getId(),
                            artwork.getStudent().getName(),
                            artwork.getTitle(),
                            artwork.getImageUrl(),
                            artwork.getPdfPage()
                    ))
                    .toList();

    return new ExhibitionResponse(
            exhibition.getId(),
            exhibition.getYear(),
            exhibition.getTitle(),
            "/api/exhibitions/" + exhibition.getId() + "/pdf",
            exhibition.getPageCount(),
            artworkResponses
    );
}

    private boolean isHost(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        if (session == null) {
            return false;
        }

        Object userId = session.getAttribute("userId");

        if (!(userId instanceof Long id)) {
            return false;
        }

        return users.findById(id)
                .map(User::isHost)
                .orElse(false);
    }

    // Public: list all exhibition years
    @GetMapping
    public List<ExhibitionResponse> getExhibitions() {
        return exhibitions.findAll()
                .stream()
                .sorted(
                    Comparator.comparing(
                        Exhibition::getYear
                    ).reversed()
                )
                .map(this::toResponse)
                .toList();
    }

    // Host only: upload an exhibition PDF
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadExhibition(
            @RequestParam Integer year,
            @RequestParam String title,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {

        if (!isHost(request)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Host access required"));
        }

        if (year < 1900 || year > 2100 ||
            title == null || title.isBlank() ||
            title.length() > 255) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Invalid year or title"));
        }

        if (exhibitions.existsByYear(year)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                        "error",
                        "An exhibition already exists for this year"
                    ));
        }

        if (file.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Please select a PDF"));
        }

        String originalName = file.getOriginalFilename();

        if (originalName == null ||
            !originalName.toLowerCase().endsWith(".pdf")) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Only PDF files are allowed"));
        }

        Path destination = null;

        try {
            Files.createDirectories(uploadDirectory);

            String filename = UUID.randomUUID() + ".pdf";

            destination = uploadDirectory.resolve(filename);

            // Check PDF header, not just filename
            try (InputStream input = file.getInputStream()) {
                byte[] header = input.readNBytes(5);

                if (header.length != 5 ||
                    header[0] != '%' ||
                    header[1] != 'P' ||
                    header[2] != 'D' ||
                    header[3] != 'F' ||
                    header[4] != '-') {

                    return ResponseEntity.badRequest()
                            .body(Map.of(
                                "error",
                                "The uploaded file is not a valid PDF"
                            ));
                }
            }

            try (InputStream input = file.getInputStream()) {
                Files.copy(
                    input,
                    destination,
                    StandardCopyOption.REPLACE_EXISTING
                );
            }

            Exhibition exhibition = new Exhibition();
            exhibition.setYear(year);
            exhibition.setTitle(title.trim());
            exhibition.setPdfPath(filename);
            exhibition.setPageCount(null);

            Exhibition saved = exhibitions.saveAndFlush(exhibition);

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(toResponse(saved));

        } catch (
            org.springframework.dao.DataIntegrityViolationException ex
        ) {
            if (destination != null) {
                try {
                    Files.deleteIfExists(destination);
                } catch (Exception ignored) {}
            }

            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                        "error",
                        "An exhibition already exists for this year"
                    ));

        } catch (Exception ex) {
            if (destination != null) {
                try {
                    Files.deleteIfExists(destination);
                } catch (Exception ignored) {}
            }

            return ResponseEntity.status(
                    HttpStatus.INTERNAL_SERVER_ERROR
            ).body(Map.of(
                "error",
                "Could not save exhibition PDF"
            ));
        }
    }

    // Public: view a PDF
    @GetMapping("/{id}/pdf")
    public ResponseEntity<Resource> getPdf(
            @PathVariable Long id
    ) throws Exception {

        Exhibition exhibition = exhibitions.findById(id)
                .orElse(null);

        if (exhibition == null) {
            return ResponseEntity.notFound().build();
        }

        Path filePath = uploadDirectory
                .resolve(exhibition.getPdfPath())
                .normalize();

        if (!filePath.startsWith(uploadDirectory) ||
            !Files.isRegularFile(filePath)) {

            return ResponseEntity.notFound().build();
        }

        Resource resource = new UrlResource(filePath.toUri());

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(
                    HttpHeaders.CONTENT_DISPOSITION,
                    "inline; filename=\"exhibition.pdf\""
                )
                .body(resource);
    }
}
