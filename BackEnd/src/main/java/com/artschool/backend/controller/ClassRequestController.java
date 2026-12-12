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
    private void requireHost(Long id) {
        if (id == null || !Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "select exists(select 1 from users where id = ? and is_host = true)", Boolean.class, id)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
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
        String username,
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
            request.getAccountId() == null ? null : jdbcTemplate.queryForList(
                "select username from users where id = ?", String.class, request.getAccountId()
            ).stream().findFirst().orElse(null),
            request.getCreatedAt()
        );
    }

    // VISITOR: Submit a registration request
    @Transactional
    @PostMapping("/{classId}/requests")
    public ResponseEntity<RequestResponse> submit(
        @PathVariable Long classId,
        @SessionAttribute(value = "userId", required = false) Long accountId,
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

        if (accountId != null) {
            jdbcTemplate.queryForObject("select id from users where id = ? for update", Long.class, accountId);
            if (!jdbcTemplate.queryForList("""
                    select class_id from class_requests
                    where account_id = ? and class_id = ? and status in ('PENDING','ACCEPTED')
                    union all
                    select class_id from class_students where user_id = ? and class_id = ?
                    """, Long.class, accountId, classId, accountId, classId).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Already registered for this class");
            }
            request.setAccountId(accountId);
        }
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
    public List<RequestResponse> getAllRequests(@SessionAttribute(value = "userId", required = false) Long accountId) {
        requireHost(accountId);
        return requestRepository
            .findAllByOrderByCreatedAtDesc()
            .stream()
            .map(this::toResponse)
            .toList();
    }

    // HOST: View requests for a specific class
    @GetMapping("/{classId}/requests")
    public List<RequestResponse> getClassRequests(
        @SessionAttribute(value = "userId", required = false) Long accountId,
        @PathVariable Long classId
    ) {
        requireHost(accountId);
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
        @SessionAttribute(value = "userId", required = false) Long accountId,
        @PathVariable Long classId,
        @PathVariable Long requestId,
        @RequestBody StatusRequest input
    ) {
        requireHost(accountId);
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

        // Match the account-before-class lock order used by account deletion.
        jdbcTemplate.queryForList("""
            select id from users where id = (
              select account_id from class_requests where id = ? and class_id = ?
            ) for update
            """, Long.class, requestId, classId);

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

            if (request.getAccountId() != null) {
                try {
                    jdbcTemplate.update("insert into class_students (class_id, user_id) values (?, ?)",
                            classId, request.getAccountId());
                } catch (org.springframework.dao.DuplicateKeyException duplicate) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Already enrolled");
                }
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