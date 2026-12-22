
package com.artschool.backend.controller;

import com.artschool.backend.service.PhotoStore;

import com.artschool.backend.model.Exhibition;
import com.artschool.backend.model.Student;
import com.artschool.backend.model.StudentArtwork;
import com.artschool.backend.model.User;

import com.artschool.backend.repository.ExhibitionRepository;
import com.artschool.backend.repository.StudentRepository;
import com.artschool.backend.repository.StudentArtworkRepository;
import com.artschool.backend.repository.UserRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/student-artworks")
public class StudentArtworkController {

    private final StudentRepository students;
    private final StudentArtworkRepository artworks;
    private final ExhibitionRepository exhibitions;
    private final UserRepository users;

    private final PhotoStore photos;

    public StudentArtworkController(
            StudentRepository students,
            StudentArtworkRepository artworks,
            ExhibitionRepository exhibitions,
            UserRepository users, PhotoStore photos) {
        this.photos = photos;
        this.students = students;
        this.artworks = artworks;
        this.exhibitions = exhibitions;
        this.users = users;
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

    @org.springframework.transaction.annotation.Transactional
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadArtwork(
            @RequestParam String studentName,
            @RequestParam Integer year,
            @RequestParam Integer pdfPage,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {
        if (!isHost(request)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Host access required"));
        }

        if (studentName == null ||
                studentName.isBlank() ||
                studentName.trim().length() > 255 ||
                year == null ||
                pdfPage == null ||
                pdfPage < 1 ||
                (title != null && title.length() > 255)) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Invalid artwork details"));
        }

        Exhibition exhibition = exhibitions.findAll()
                .stream()
                .filter(item -> item.getYear().equals(year))
                .findFirst()
                .orElse(null);

        if (exhibition == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Exhibition year not found"));
        }

        if (exhibition.getPageCount() != null &&
                pdfPage > exhibition.getPageCount()) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "PDF page is out of range"));
        }

        String name = studentName.trim();

        List<Student> matches = students.findByNameIgnoreCase(name);

        if (matches.size() > 1) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Multiple students have this name"));
        }

        Student student = matches.isEmpty() ? null : matches.get(0);

        if (student != null &&
                artworks.existsByStudentIdAndExhibitionId(
                        student.getId(), exhibition.getId())) {

            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Student already has artwork in this exhibition"
                    ));
        }

        if (file.isEmpty() || file.getSize() > 10 * 1024 * 1024) {
            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "error",
                            "Choose an image smaller than 10 MB"
                    ));
        }

        String filename = file.getOriginalFilename();
        String extension = filename == null ? "" :
                filename.toLowerCase().replaceAll("^.*\\.", "");

        if (!List.of("jpg", "jpeg", "png", "webp").contains(extension)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Only JPG, PNG or WebP images"));
        }

        String imageUrl = photos.save("student-artworks", file);
        if (student == null) {
            student = new Student();
            student.setName(name);
            student = students.save(student);
        }

        StudentArtwork artwork = new StudentArtwork();
        artwork.setStudent(student);
        artwork.setExhibition(exhibition);
        artwork.setPdfPage(pdfPage);
        artwork.setTitle(title == null ? null : title.trim());
        artwork.setImageUrl(imageUrl);

        StudentArtwork saved = artworks.saveAndFlush(artwork);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of(
                        "id", saved.getId(),
                        "message", "Student artwork saved"
                ));

    }

    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<byte[]> getImage(@PathVariable String filename) {
        return photos.read("student-artworks", filename);
    }

    public record UpdateArtworkRequest(
            String studentName,
            Integer year,
            Integer pdfPage,
            String title
    ) {}

    @PutMapping("/{id}")
    public ResponseEntity<?> updateArtwork(
            @PathVariable Long id,
            @RequestBody UpdateArtworkRequest data,
            HttpServletRequest request
    ) {
        if (!isHost(request)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Host access required"));
        }

        StudentArtwork artwork = artworks.findById(id).orElse(null);

        if (artwork == null) {
            return ResponseEntity.notFound().build();
        }

        if (data.studentName() == null ||
                data.studentName().isBlank() ||
                data.studentName().trim().length() > 255 ||
                data.year() == null ||
                data.pdfPage() == null ||
                data.pdfPage() < 1 ||
                (data.title() != null && data.title().length() > 255)) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Invalid artwork details"));
        }

        Exhibition exhibition = exhibitions.findAll()
                .stream()
                .filter(item -> item.getYear().equals(data.year()))
                .findFirst()
                .orElse(null);

        if (exhibition == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Exhibition not found"));
        }

        if (exhibition.getPageCount() != null &&
                data.pdfPage() > exhibition.getPageCount()) {

            return ResponseEntity.badRequest()
                    .body(Map.of("error", "PDF page is out of range"));
        }

        String name = data.studentName().trim();
        Student currentStudent = artwork.getStudent();

        // Reuse an existing student when the name changes.
        List<Student> matches = students.findByNameIgnoreCase(name);

        if (matches.size() > 1) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Multiple students have this name"));
        }

        Student targetStudent;

        if (currentStudent.getName().equalsIgnoreCase(name)) {
            targetStudent = currentStudent;
        } else if (!matches.isEmpty()) {
            targetStudent = matches.get(0);
        } else {
            targetStudent = new Student();
            targetStudent.setName(name);
        }

        // Prevent two artworks for the same student in one exhibition.
      // Prevent two artworks for the same student in one exhibition.
final Long targetStudentId = targetStudent.getId();

boolean duplicate = targetStudentId != null &&
        artworks.findByExhibitionId(exhibition.getId())
                .stream()
                .anyMatch(other ->
                        !other.getId().equals(id) &&
                        targetStudentId.equals(
                                other.getStudent().getId()
                        )
                );

        if (duplicate) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "error",
                            "Student already has artwork in this exhibition"
                    ));
        }

        // Save a new student only after validation.
        if (targetStudent.getId() == null) {
            targetStudent = students.save(targetStudent);
        }

        artwork.setStudent(targetStudent);
        artwork.setExhibition(exhibition);
        artwork.setPdfPage(data.pdfPage());
        artwork.setTitle(
                data.title() == null ? null : data.title().trim()
        );

        artworks.save(artwork);

        return ResponseEntity.ok(
                Map.of("message", "Artwork updated successfully")
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteArtwork(
            @PathVariable Long id,
            HttpServletRequest request
    ) {
        if (!isHost(request)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Host access required"));
        }

        StudentArtwork artwork = artworks.findById(id).orElse(null);

        if (artwork == null) {
            return ResponseEntity.notFound().build();
        }

        artworks.delete(artwork);

        return ResponseEntity.ok(
                Map.of("message", "Artwork deleted successfully")
        );
    }

}
