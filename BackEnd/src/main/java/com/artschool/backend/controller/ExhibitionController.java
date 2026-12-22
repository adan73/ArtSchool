
package com.artschool.backend.controller;

import com.artschool.backend.model.Exhibition;
import com.artschool.backend.service.BookStorage;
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

import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import java.util.Comparator;
import java.util.List;

import java.util.UUID;


import com.artschool.backend.repository.StudentArtworkRepository;
@RestController
@RequestMapping("/api/exhibitions")
public class ExhibitionController {

    private final ExhibitionRepository exhibitions;
    private final UserRepository users;
    private final StudentArtworkRepository artworks;
    private final BookStorage storage;
    private final Path uploadDirectory =
            Paths.get("uploads", "exhibitions")
                    .toAbsolutePath()
                    .normalize();

  public ExhibitionController(
        ExhibitionRepository exhibitions,
        UserRepository users,
        StudentArtworkRepository artworks,
        BookStorage storage
) {
    this.storage = storage;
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
            String description,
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
            exhibition.getDescription(),
            exhibition.getPdfPath().isBlank() ? null : "/api/exhibitions/" + exhibition.getId() + "/pdf?v=" + exhibition.getPdfPath().hashCode(),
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

    @Transactional
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadExhibition(
            @RequestParam Integer year, @RequestParam String title,
            @RequestParam(defaultValue = "") String description,
            @RequestParam("file") MultipartFile file, HttpServletRequest request) {
        if (!isHost(request)) return ResponseEntity.status(403).build();
        return saveBook(new Exhibition(), year, title, description, file);
    }

    @Transactional
    @PutMapping(value="/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> editExhibition(
            @PathVariable Long id, @RequestParam Integer year, @RequestParam String title,
            @RequestParam(defaultValue = "") String description,
            @RequestParam(value="file", required=false) MultipartFile file, HttpServletRequest request) {
        if (!isHost(request)) return ResponseEntity.status(403).build();
        var book = exhibitions.lockBook(id).orElse(null);
        if (book == null) return ResponseEntity.notFound().build();
        return saveBook(book, year, title, description, file);
    }

    private ResponseEntity<?> saveBook(Exhibition book, Integer year, String title,
                                       String description, MultipartFile file) {
        boolean creating = book.getId() == null;
        if (year < 1900 || year > 2100 || title.isBlank() || title.length() > 255
                || description.length() > 4000 || (creating && file == null))
            return ResponseEntity.badRequest().build();
        if (!year.equals(book.getYear()) && exhibitions.existsByYear(year))
            return ResponseEntity.status(409).build();

        if (file != null) {
            String name = file.getOriginalFilename();
            if (file.isEmpty() || name == null || !name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf"))
                return ResponseEntity.badRequest().build();
            String next = UUID.randomUUID() + ".pdf";
            try (var input = new java.io.BufferedInputStream(file.getInputStream())) {
                input.mark(5);
                if (!java.util.Arrays.equals(input.readNBytes(5), "%PDF-".getBytes(java.nio.charset.StandardCharsets.US_ASCII)))
                    return ResponseEntity.badRequest().build();
                input.reset();
                Files.createDirectories(uploadDirectory);
                cleanupAfterTransaction(book.getPdfPath(), next);
                Files.copy(input, uploadDirectory.resolve(next));
                storage.save(next, uploadDirectory.resolve(next));
                storage.remove(book.getPdfPath());
            } catch (java.io.IOException ex) {
                throw new org.springframework.web.server.ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR, "Unable to store book", ex);
            }
            book.setPdfPath(next);
            book.setPageCount(null);
        }
        book.setYear(year);
        book.setTitle(title.strip());
        book.setDescription(description.strip());
        var saved = exhibitions.saveAndFlush(book);
        return ResponseEntity.status(creating ? 201 : 200).body(toResponse(saved));
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBook(@PathVariable Long id, HttpServletRequest request) {
        if (!isHost(request)) return ResponseEntity.status(403).build();
        var book = exhibitions.lockBook(id).orElse(null);
        if (book == null) return ResponseEntity.notFound().build();
        cleanupAfterTransaction(book.getPdfPath(), null);
        storage.remove(book.getPdfPath());
        if (artworks.findByExhibitionId(id).isEmpty()) {
            exhibitions.delete(book);
            return ResponseEntity.noContent().build();
        }
        // Keep the exhibition and its existing artwork links for a future replacement.
        book.setPdfPath("");
        book.setPageCount(null);
        book.setDescription(null);
        return ResponseEntity.ok(toResponse(book));
    }

    private void cleanupAfterTransaction(String previous, String replacement) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status == STATUS_UNKNOWN) return;
                String obsolete = status == STATUS_COMMITTED ? previous : replacement;
                if (obsolete == null || obsolete.isBlank()) return;
                Path file = uploadDirectory.resolve(obsolete).normalize();
                if (!uploadDirectory.equals(file.getParent()) || !obsolete.endsWith(".pdf")) return;
                try { Files.deleteIfExists(file); }
                catch (java.io.IOException e) {
                    org.slf4j.LoggerFactory.getLogger(ExhibitionController.class).warn("Old exhibition PDF cleanup failed",e);
                }
            }
        });
    }

    // Public: view a PDF
    @GetMapping("/{id}/pdf")
    public ResponseEntity<Resource> getPdf(
            @PathVariable Long id
    ) throws Exception {

        Exhibition exhibition = exhibitions.findById(id)
                .orElse(null);

        if (exhibition == null || exhibition.getPdfPath().isBlank()) {
            return ResponseEntity.notFound().build();
        }

        Path filePath = uploadDirectory
                .resolve(exhibition.getPdfPath())
                .normalize();

        if (!uploadDirectory.equals(filePath.getParent()) || !filePath.toString().endsWith(".pdf") ||
            !storage.restore(filePath)) {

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
