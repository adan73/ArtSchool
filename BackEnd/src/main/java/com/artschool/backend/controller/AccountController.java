package com.artschool.backend.controller;

import com.artschool.backend.service.BrowserLogins;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/account")
public class AccountController {
    private final JdbcTemplate db;

    private final BrowserLogins logins;

    public AccountController(JdbcTemplate db, BrowserLogins logins) {
        this.db = db;
        this.logins = logins;
    }

    public record Registration(long id, String className, String fullName, String status,
                               LocalDateTime createdAt, String declineReason, String username,
                               LocalDateTime enrolledAt, boolean enrollmentOnly) {}
    public record Confirmation(String password) {}

    private long owner(HttpSession session) {
        if (session.getAttribute("userId") instanceof Long id) return id;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }

    public record PasswordChange(String currentPassword, String newPassword) {}

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void changePassword(HttpServletRequest request, HttpServletResponse response,
                               @RequestBody PasswordChange input) {
        var session = request.getSession(false);
        if (session == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        long id = owner(session);
        String next = input.newPassword();
        if (next == null || next.isBlank() || next.length() < 8 || next.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);

        var hashes = db.queryForList(
                "select password_hash from users where id=? and suspended is not true for update", String.class, id);
        if (hashes.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var encoder = new BCryptPasswordEncoder();
        String current = input.currentPassword();
        if (current == null || current.getBytes(StandardCharsets.UTF_8).length > 72
                || !encoder.matches(current, hashes.get(0)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (next.equals(current)) throw new ResponseStatusException(HttpStatus.CONFLICT);

        db.update("""
            update users set password_hash=?, reset_digest=null, reset_until=null, updated_at=current_timestamp
            where id=?
            """, encoder.encode(next), id);
        db.update("delete from browser_logins where user_id=?", id);
        logins.issue(id, request, response);
        request.changeSessionId();
    }

    @GetMapping("/registrations")
    public List<Registration> list(HttpSession session) {
        long id = owner(session);
        return db.query("""
            select r.id, c.name, r.full_name, r.status, r.created_at, r.decline_reason,
                   u.username, s.enrolled_at, false
            from class_requests r
            join users u on u.id = r.account_id
            left join classes c on c.id = r.class_id
            left join class_students s on s.request_id = r.id
                and r.status = 'ACCEPTED'
            where r.account_id = ?
            union all
            select s.id, c.name, coalesce(nullif(trim(concat(u.first_name, ' ', u.last_name)), ''), u.username),
                   'ACCEPTED', s.enrolled_at, null, u.username, s.enrolled_at, true
            from class_students s
            join users u on u.id = s.user_id
            join classes c on c.id = s.class_id
            where s.user_id = ? and s.request_id is null
            order by 5 desc
            """, (rs, i) -> new Registration(rs.getLong(1), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getObject(5, LocalDateTime.class), rs.getString(6),
                rs.getString(7), rs.getObject(8, LocalDateTime.class), rs.getBoolean(9)), id, id);
    }

    // Lock classes first, in the same order as host decisions. Read status only after locking.
    private void remove(long owner, Long requestId) {
        String filter = requestId == null ? "" : " and id = ?";
        Object[] args = requestId == null ? new Object[]{owner, owner} : new Object[]{owner, requestId};
        List<Long> classes = db.queryForList(
            "select distinct class_id from class_requests where account_id = ?" + filter
                + (requestId == null ? " union select class_id from class_students where user_id = ?" : "")
                + " order by class_id",
            Long.class, args);
        if (requestId != null && classes.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        for (long classId : classes) {
            db.queryForList("select id from classes where id = ? for update", Long.class, classId);
            String where = " where class_id = ? and account_id = ?" + filter;
            Object[] params = requestId == null ? new Object[]{classId, owner} : new Object[]{classId, owner, requestId};
            List<String> statuses = db.queryForList("select status from class_requests" + where + " for update",
                    String.class, params);
            if (requestId != null && (statuses.isEmpty() || !List.of("PENDING", "ACCEPTED").contains(statuses.get(0))))
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            long seats = statuses.stream().filter("ACCEPTED"::equals).count();
            // Linked seats are deleted by the request FK. Only count standalone rows separately.
            if (requestId == null) {
                seats += db.update("delete from class_students where user_id=? and class_id=? and request_id is null",
                        owner, classId);
            }
            if (seats > 0) db.update("update classes set enrolled_students = greatest(0, enrolled_students - ?) where id = ?",
                    (int) seats, classId);
            db.update("delete from class_requests" + where, params);
        }
    }

    @DeleteMapping("/enrollments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void cancelEnrollment(HttpSession session, @PathVariable Long id) {
        long userId = owner(session);
        List<Long> classes = db.queryForList("""
            select id from classes where id in
            (select class_id from class_students where id = ? and user_id = ?) for update
            """, Long.class, id, userId);
        if (classes.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        int removed = db.update("""
            delete from class_students where id = ? and user_id = ? and class_id = ? and request_id is null
            """, id, userId, classes.get(0));
        if (removed != 1) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("update classes set enrolled_students = greatest(0, enrolled_students - 1) where id = ?", classes.get(0));
    }

    @DeleteMapping("/registrations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void cancel(HttpSession session, @PathVariable Long id) {
        remove(owner(session), id);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(HttpSession session, @RequestBody Confirmation input) {
        long id = owner(session);
        List<String> hashes = db.queryForList("select password_hash from users where id = ? for update", String.class, id);
        if (hashes.isEmpty() || input.password() == null ||
                !new BCryptPasswordEncoder().matches(input.password(), hashes.get(0)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        deleteLockedAccount(id);
        session.invalidate();
    }

    // Both callers lock the user row before releasing seats in the same transaction.
    void deleteLockedAccount(long id) {
        if (Boolean.TRUE.equals(db.queryForObject("select is_owner from users where id=?", Boolean.class,id)))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        remove(id, null);
        db.update("delete from users where id = ?", id);
    }
}