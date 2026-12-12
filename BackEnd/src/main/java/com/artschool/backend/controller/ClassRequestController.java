
package com.artschool.backend.controller;

import com.artschool.backend.model.ClassRequest;
import com.artschool.backend.repository.ClassRequestRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

import com.artschool.backend.service.ClassRequestEmailService;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@RestController
@RequestMapping("/api/classes")
@CrossOrigin(
    origins = "http://localhost:5173",
    allowCredentials = "true"
)
public class ClassRequestController {

    private final ClassRequestRepository requestRepository;
private final JdbcTemplate jdbcTemplate;
private final ClassRequestEmailService emailService;

public ClassRequestController(
    ClassRequestRepository requestRepository,
    JdbcTemplate jdbcTemplate,
    ClassRequestEmailService emailService
) {
    this.requestRepository = requestRepository;
    this.jdbcTemplate = jdbcTemplate;
    this.emailService = emailService;
}
    public record SubmitRequest(
        String fullName,
        Integer age,
        String phone,
        String email,
        String notes
    ) {}

    public record StatusRequest(
        String status,
        String declineReason
    ) {}

    public record RequestResponse(
        Long id,
        Long classId,
        String className,
        String fullName,
        Integer age,
        String phone,
        String email,
        String notes,
        String status,
        String declineReason,
        LocalDateTime createdAt
    ) {}

    private String getClassName(Long classId) {
        List<String> names = jdbcTemplate.queryForList(
            "SELECT name FROM classes WHERE id = ?",
            String.class,
            classId
        );

        if (names.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Class not found"
            );
        }

        return names.get(0);
    }

    private RequestResponse toResponse(ClassRequest request) {
        return new RequestResponse(
            request.getId(),
            request.getClassId(),
            getClassName(request.getClassId()),
            request.getFullName(),
            request.getAge(),
            request.getPhone(),
            request.getEmail(),
            request.getNotes(),
            request.getStatus(),
            request.getDeclineReason(),
            request.getCreatedAt()
        );
    }

    // VISITOR: Submit a registration request
    @PostMapping("/{classId}/requests")
    public ResponseEntity<RequestResponse> submit(
        @PathVariable Long classId,
        @RequestBody SubmitRequest input
    ) {
        getClassName(classId);

        if (
            input == null ||
            input.fullName() == null ||
            input.fullName().isBlank() ||
            input.fullName().length() > 150 ||
            input.age() == null ||
            input.age() < 4 ||
            input.age() > 100 ||
            input.phone() == null ||
            input.phone().isBlank() ||
            input.phone().length() > 40 ||
            input.email() == null ||
            input.email().isBlank() ||
            input.email().length() > 255 ||
            !input.email().matches(
                "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"
            )
        ) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Please provide valid registration details"
            );
        }

        ClassRequest request = new ClassRequest();

        request.setClassId(classId);
        request.setFullName(input.fullName().trim());
        request.setAge(input.age());
        request.setPhone(input.phone().trim());
        request.setEmail(input.email().trim());
        request.setNotes(
            input.notes() == null
                ? ""
                : input.notes().trim()
        );
        request.setStatus("PENDING");

     
ClassRequest saved = requestRepository.save(request);

RequestResponse result = toResponse(saved);

try {
    emailService.sendNewRegistrationEmail(
        saved.getFullName(),
        saved.getAge(),
        saved.getPhone(),
        saved.getEmail(),
        result.className(),
        saved.getNotes()
    );
} catch (Exception e) {
    System.err.println(
        "Failed to send host registration email: " +
        e.getMessage()
    );
}

return ResponseEntity
    .status(HttpStatus.CREATED)
    .body(result);
}

// HOST: View all registration requests
@GetMapping("/requests")
    public List<RequestResponse> getAllRequests() {
        return requestRepository
            .findAllByOrderByCreatedAtDesc()
            .stream()
            .map(this::toResponse)
            .toList();
    }

    // HOST: View requests for a specific class
    @GetMapping("/{classId}/requests")
    public List<RequestResponse> getClassRequests(
        @PathVariable Long classId
    ) {
        getClassName(classId);

        return requestRepository
            .findByClassIdOrderByCreatedAtDesc(classId)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    // HOST: Accept or decline an applicant
    @PatchMapping("/{classId}/requests/{requestId}/status")
    @Transactional
    public RequestResponse updateStatus(
        @PathVariable Long classId,
        @PathVariable Long requestId,
        @RequestBody StatusRequest input
    ) {
        if (
            input == null ||
            input.status() == null ||
            !List.of("ACCEPTED", "DECLINED")
                .contains(input.status())
        ) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Status must be ACCEPTED or DECLINED"
            );
        }

        // Lock the class row while making a decision.
        // This prevents two requests from taking the last seat.
        List<Integer> classRows = jdbcTemplate.query(
            """
            SELECT enrolled_students
            FROM classes
            WHERE id = ?
            FOR UPDATE
            """,
            (rs, rowNum) -> rs.getInt("enrolled_students"),
            classId
        );

        if (classRows.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Class not found"
            );
        }

        ClassRequest request = requestRepository
            .findById(requestId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Request not found"
            ));

        if (!request.getClassId().equals(classId)) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Request does not belong to this class"
            );
        }

        if (!"PENDING".equals(request.getStatus())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "This request has already been decided"
            );
        }

        if ("ACCEPTED".equals(input.status())) {

            int updatedRows = jdbcTemplate.update(
                """
                UPDATE classes
                SET enrolled_students = enrolled_students + 1
                WHERE id = ?
                  AND enrolled_students < max_students
                """,
                classId
            );

            if (updatedRows == 0) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Class is full. Cannot accept more students."
                );
            }

            request.setStatus("ACCEPTED");
            request.setDeclineReason(null);

        } else {

            String reason = input.declineReason() == null
                ? ""
                : input.declineReason().trim();

            if (reason.isBlank()) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please enter a decline reason"
                );
            }

            if (reason.length() > 2000) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Decline reason is too long"
                );
            }

            request.setStatus("DECLINED");
            request.setDeclineReason(reason);
        }

ClassRequest saved = requestRepository.save(request);

RequestResponse result = toResponse(saved);

String studentEmail = saved.getEmail();
String studentName = saved.getFullName();
String className = result.className();
String decision = saved.getStatus();
String reason = saved.getDeclineReason();

TransactionSynchronizationManager.registerSynchronization(
    new TransactionSynchronization() {
        @Override
        public void afterCommit() {
            try {
                emailService.sendDecisionEmail(
                    studentEmail,
                    studentName,
                    className,
                    decision,
                    reason
                );
            } catch (Exception e) {
                System.err.println(
                    "Failed to send registration email: " +
                    e.getMessage()
                );
            }
        }
    }
);

return result;

    }
}
