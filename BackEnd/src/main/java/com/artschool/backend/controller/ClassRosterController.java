package com.artschool.backend.controller;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/classes/{classId}/students")
public class ClassRosterController {
    private final JdbcTemplate db;

    public ClassRosterController(JdbcTemplate db) { this.db = db; }

    public record Student(String key, Long accountId, String username, String fullName,
                          Integer age, String phone, String email, String notes) {}
    public record Details(String fullName, Integer age, String phone, String email, String notes) {}
    public record Transfer(long destinationId) {}

    private void requireHost(HttpSession session) {
        if (!(session.getAttribute("userId") instanceof Long id) ||
                db.queryForList("select id from users where id = ? and is_host = true", Long.class, id).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    // A linked request and enrollment describe one student. Keep guest and standalone rows visible.
    private List<Student> students(long classId) {
        return db.query("""
            select concat('request-',r.id), r.account_id, u.username, r.full_name, r.age, r.phone, r.email, r.notes
            from class_requests r left join users u on u.id = r.account_id
            where r.class_id = ? and r.status = 'ACCEPTED'
            union all
            select concat('enrollment-',s.id), s.user_id, u.username,
                   coalesce(nullif(trim(concat(u.first_name,' ',u.last_name)),''),u.username),
                   null, '', u.email, ''
            from class_students s join users u on u.id = s.user_id
            where s.class_id = ? and not exists (
                select 1 from class_requests r where r.account_id = s.user_id
                and r.class_id = s.class_id and r.status = 'ACCEPTED'
            ) order by 4, 1
            """, (rs, i) -> new Student(rs.getString(1), rs.getObject(2, Long.class),
                rs.getString(3), rs.getString(4), rs.getObject(5, Integer.class), rs.getString(6),
                rs.getString(7), rs.getString(8)), classId, classId);
    }

    @GetMapping
    public List<Student> list(HttpSession session, @PathVariable long classId) {
        requireHost(session);
        return students(classId);
    }

    private Student find(long classId, String key) {
        return students(classId).stream().filter(s -> s.key().equals(key)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private Student lock(HttpSession session, long classId, String key, long destination) {
        requireHost(session);
        Student before = find(classId, key);
        // Account first, then class IDs in ascending order, including opposite-direction moves.
        if (before.accountId() != null)
            db.queryForList("select id from users where id = ? for update", Long.class, before.accountId());
        List<Long> locked = db.queryForList(
                "select id from classes where id in (?, ?) order by id for update", Long.class, classId, destination);
        if (!locked.contains(classId) || !locked.contains(destination))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Student current = find(classId, key);
        if (!Objects.equals(before.accountId(), current.accountId()))
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        return current;
    }

    private long rowId(Student student) {
        return Long.parseLong(student.key().split("-")[1]);
    }

    @PutMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void edit(HttpSession session, @PathVariable long classId, @PathVariable String key,
                     @RequestBody Details data) {
        Student student = lock(session, classId, key, classId);
        if (data.fullName() == null || data.fullName().isBlank() || data.fullName().length() > 150 ||
            data.age() == null || data.age() < 4 || data.age() > 100 ||
            data.phone() == null || data.phone().isBlank() || data.phone().length() > 40 ||
            data.email() == null || data.email().length() > 255 ||
            !data.email().trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String notes = data.notes() == null ? "" : data.notes().trim();
        if (key.startsWith("request-")) {
            db.update("""
                update class_requests set full_name=?, age=?, phone=?, email=?, notes=?
                where id=? and class_id=? and status='ACCEPTED'
                """, data.fullName().trim(), data.age(), data.phone().trim(), data.email().trim(),
                    notes, rowId(student), classId);
        } else {
            db.update("""
                insert into class_requests(class_id,account_id,full_name,age,phone,email,notes,status,created_at)
                select class_id,user_id,?,?,?,?,?,'ACCEPTED',coalesce(enrolled_at,current_timestamp)
                from class_students where id=? and class_id=?
                """, data.fullName().trim(), data.age(), data.phone().trim(), data.email().trim(),
                    notes, rowId(student), classId);
        }
    }

    @PostMapping("/{key}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void move(HttpSession session, @PathVariable long classId, @PathVariable String key,
                     @RequestBody Transfer transfer) {
        long target = transfer.destinationId();
        Student student = lock(session, classId, key, target);
        if (classId == target) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if (student.accountId() != null && !db.queryForList("""
            select class_id from class_requests where class_id=? and account_id=? and status in ('PENDING','ACCEPTED')
            union all select class_id from class_students where class_id=? and user_id=?
            """, Long.class, target, student.accountId(), target, student.accountId()).isEmpty())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already registered");
        if (db.update("""
            update classes set enrolled_students=enrolled_students+1
            where id=? and enrolled_students < max_students
            """, target) != 1)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Class full");
        if (key.startsWith("request-"))
            db.update("update class_requests set class_id=? where id=? and class_id=?", target, rowId(student), classId);
        if (student.accountId() != null) {
            int updated = db.update("update class_students set class_id=? where class_id=? and user_id=?",
                    target, classId, student.accountId());
            if (updated == 0)
                db.update("insert into class_students(class_id,user_id) values(?,?)", target, student.accountId());
        }
        releaseSeat(classId);
    }

    @DeleteMapping("/{key}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void remove(HttpSession session, @PathVariable long classId, @PathVariable String key) {
        Student student = lock(session, classId, key, classId);
        if (key.startsWith("request-"))
            db.update("delete from class_requests where id=? and class_id=?", rowId(student), classId);
        if (student.accountId() != null)
            db.update("delete from class_students where user_id=? and class_id=?", student.accountId(), classId);
        releaseSeat(classId);
    }

    private void releaseSeat(long classId) {
        db.update("update classes set enrolled_students=greatest(0,enrolled_students-1) where id=?", classId);
    }
}