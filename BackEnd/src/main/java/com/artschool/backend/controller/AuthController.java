package com.artschool.backend.controller;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.User;
import com.artschool.backend.repository.UserRepository;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpServletResponse;
import com.artschool.backend.service.BrowserLogins;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
public class AuthController {

    private final UserRepository users;
    private final com.artschool.backend.service.AccountMail accountMail;

    private final BCryptPasswordEncoder encoder =
            new BCryptPasswordEncoder();

    private final BrowserLogins logins;
    public AuthController(UserRepository users, BrowserLogins logins, com.artschool.backend.service.AccountMail accountMail) {
        this.accountMail = accountMail;
        this.logins = logins;
        this.users = users;
    }

    // Request models
    public record RegisterRequest(
            String username,
            String email,
            String password,
            String firstName,
            String lastName
    ) {}

    public record LoginRequest(
            String email,
            String password
    ) {}

    // Safe response: never return password hash
    public record UserResponse(
            Long id,
            String username,
            String email,
            String firstName,
            String lastName,
            String avatar,
            java.time.OffsetDateTime createdAt,
            boolean emailVerified,
            boolean isOwner,
            boolean isHost
    ) {
        public static UserResponse from(User user) {
            return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getAvatar(),
                user.getCreatedAt(),
                user.isEmailVerified(),
                user.isOwner(),
                user.isHost()
            );
        }
    }

    // REGISTER
    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody RegisterRequest request
    ) {

        if (
            request.username() == null ||
            request.username().isBlank() ||
            request.username().length() > 50 ||

            request.email() == null ||
            !request.email().contains("@") ||
            request.email().length() > 255 ||

            request.password() == null ||
            request.password().length() < 8 ||

            (request.firstName() != null &&
             request.firstName().length() > 100) ||

            (request.lastName() != null &&
             request.lastName().length() > 100)
        ) {
            return ResponseEntity.badRequest().body(
                Map.of(
                    "error",
                    "Invalid registration details; password must be at least 8 characters"
                )
            );
        }

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        String username = request.username().trim();

        if (
            users.existsByEmailIgnoreCase(email) ||
            users.existsByUsernameIgnoreCase(username)
        ) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                        "error",
                        "Username or email already exists"
                    ));
        }

        User user = new User();

        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(
            encoder.encode(request.password())
        );
        user.setFirstName(request.firstName());
        user.setLastName(request.lastName());


        try {
            User savedUser = users.save(user);
            accountMail.queue(savedUser.getEmail(), false);

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(UserResponse.from(savedUser));

        } catch (
            org.springframework.dao.DataIntegrityViolationException ex
        ) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .body(Map.of(
                        "error",
                        "Username or email already exists"
                    ));
        }
    }

    // LOGIN
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody LoginRequest request,
            HttpServletRequest httpRequest, HttpServletResponse response
    ) {

        if (
            request.email() == null ||
            request.password() == null
        ) {
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                        "error",
                        "Invalid credentials"
                    ));
        }

        return users
            .findByEmailIgnoreCase(
                request.email().trim()
            )
            .filter(user -> !user.isSuspended() &&
                encoder.matches(
                    request.password(),
                    user.getPasswordHash()
                )
            )
            .<ResponseEntity<?>>map(user -> {

                logins.issue(user.getId(), httpRequest, response);
                // Create login session
                HttpSession session =
                    httpRequest.getSession(true);

                // Protect against session fixation
                httpRequest.changeSessionId();

                // Store only the user's ID
                session.setAttribute(
                    "userId",
                    user.getId()
                );

                return ResponseEntity.ok(
                    UserResponse.from(user)
                );
            })
            .orElseGet(() ->
                ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                        "error",
                        "Invalid credentials"
                    ))
            );
    }

    // CHECK CURRENT USER
    @GetMapping("/me")
    public ResponseEntity<?> me(
            HttpServletRequest request
    ) {

        HttpSession session =
            request.getSession(false);

        if (session == null) {
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .build();
        }

        Object userId =
            session.getAttribute("userId");

        if (!(userId instanceof Long id)) {
            return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .build();
        }

        return users.findById(id)
            .<ResponseEntity<?>>map(user ->
                ResponseEntity.ok(
                    UserResponse.from(user)
                )
            )
            .orElseGet(() -> {
                session.invalidate();

                return ResponseEntity
                    .status(HttpStatus.UNAUTHORIZED)
                    .build();
            });
    }

    public record ProfileUpdate(String username, String email, String firstName,
                                String lastName, String currentPassword, String avatar) {}

    @PutMapping("/me")
    public ResponseEntity<?> updateProfile(
            @SessionAttribute(value = "userId", required = false) Long id,
            @RequestBody ProfileUpdate input) {
        User user = id == null ? null : users.findById(id).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();

        String username = input.username() == null ? "" : input.username().trim();
        String email = input.email() == null ? "" : input.email().trim().toLowerCase(Locale.ROOT);
        String first = input.firstName() == null ? "" : input.firstName().trim();
        String last = input.lastName() == null ? "" : input.lastName().trim();
        if (username.isBlank() || username.length() > 50 || first.length() > 100
                || last.length() > 100 || email.length() > 255 || !email.matches("[^\\s@]+@[^\\s@]+")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Check your username, email and name lengths."));
        }

        boolean changingEmail = !email.equalsIgnoreCase(user.getEmail());
        if (changingEmail && (input.currentPassword() == null
                || !encoder.matches(input.currentPassword(), user.getPasswordHash()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Check your current password to change your email."));
        }
        if ((changingEmail && users.existsByEmailIgnoreCase(email))
                || (!username.equalsIgnoreCase(user.getUsername()) && users.existsByUsernameIgnoreCase(username))) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "That username or email is already in use."));
        }
        if (input.avatar() != null) {
            String image = input.avatar();
            if (!image.isEmpty() && (image.length() > 300000 || !image.startsWith("data:image/jpeg;base64,/9j/")
                    || !image.substring(23).matches("[A-Za-z0-9+/]+=*"))) {
                return ResponseEntity.badRequest().body(Map.of("error", "Choose a smaller profile photo."));
            }
            user.setAvatar(image.isEmpty() ? null : image);
        }
        user.setUsername(username);
        if (changingEmail) user.clearVerification();
        user.setEmail(email);
        user.setFirstName(first);
        user.setLastName(last);
        try {
            var saved = users.saveAndFlush(user);
            if (changingEmail) accountMail.queue(saved.getEmail(), false);
            return ResponseEntity.ok(UserResponse.from(saved));
        } catch (org.springframework.dao.DataIntegrityViolationException conflict) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "That username or email is already in use."));
        }
    }

    // LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request, HttpServletResponse response) {
        logins.logout(request, response);

        HttpSession session =
            request.getSession(false);

        if (session != null) {
            session.invalidate();
        }

        return ResponseEntity.ok(
            Map.of("message", "Logged out successfully")
        );
    }
}