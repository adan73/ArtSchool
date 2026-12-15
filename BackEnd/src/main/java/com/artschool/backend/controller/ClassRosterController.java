package com.artschool.backend.controller;

import com.artschool.backend.model.ClassRequest;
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
                          Integer age, Integer grade, String phone, String email, String notes) {}
    public record Details(String fullName, Integer age, Integer grade, String phone, String email, String notes) {}
    public record Transfer(long destinationId) {}

    private void requireHost(HttpSession session) {
        if (!(session.getAttribute("userId") instanceof Long id) ||
                db.queryForList("select id from users where id = ? and is_host = true", Long.class, id).isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    // A linked request and enrollment describe one student. Keep guest and standalone rows visible.
    private List<Student> students(long classId) {
        return db.query("""
            select concat('request-',r.id), r.account_id, u.username, r.full_name, r.age, r.grade, r.phone, r.email, r.notes
            from class_requests r left join users u on u.id = r.account_id
            where r.class_id = ? and r.status = 'ACCEPTED'
            union all
            select concat('enrollment-',s.id), s.user_id, u.username,
                   coalesce(nullif(trim(concat(u.first_name,' ',u.last_name)),''),u.username),
                   null, null, '', u.email, ''
            from class_students s join users u on u.id = s.user_id
            where s.class_id = ? and s.request_id is null order by 4, 1
            """, (rs, i) -> new Student(rs.getString(1), rs.getObject(2, Long.class),
                rs.getString(3), rs.getString(4), rs.getObject(5, Integer.class), rs.getObject(6, Integer.class), rs.getString(7),
                rs.getString(8), rs.getString(9)), classId, classId);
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
            !ClassRequest.validLevel(data.age(), data.grade()) ||
            data.phone() == null || data.phone().isBlank() || data.phone().length() > 40 ||
            data.email() == null || data.email().length() > 255 ||
            !data.email().trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String notes = data.notes() == null ? "" : data.notes().trim();
        if (key.startsWith("request-")) {
            db.update("""
                update class_requests set full_name=?, age=?, grade=?, phone=?, email=?, notes=?
                where id=? and class_id=? and status='ACCEPTED'
                """, data.fullName().trim(), data.age(), data.grade(), data.phone().trim(), data.email().trim(),
                    notes, rowId(student), classId);
        } else {
            // Legacy enrollment without a request. Attach only the new record for this student.
            var keys = new org.springframework.jdbc.support.GeneratedKeyHolder();
            db.update(connection -> {
                var statement = connection.prepareStatement("""
                    insert into class_requests(class_id,account_id,full_name,age,grade,phone,email,notes,status,created_at)
                    select class_id,user_id,?,?,?,?,?,?,'ACCEPTED',coalesce(enrolled_at,current_timestamp)
                    from class_students where id=? and class_id=? and request_id is null
                    """, new String[]{"id"});
                statement.setString(1, data.fullName().trim());
                statement.setObject(2, data.age());
                statement.setObject(3, data.grade());
                statement.setString(4, data.phone().trim());
                statement.setString(5, data.email().trim());
                statement.setString(6, notes);
                statement.setLong(7, rowId(student));
                statement.setLong(8, classId);
                return statement;
            }, keys);
            db.update("update class_students set request_id=? where id=?", keys.getKey(), rowId(student));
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
        if (db.update("""
            update classes set enrolled_students=enrolled_students+1
            where id=? and enrolled_students < max_students
            """, target) != 1)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Class full");
        if (key.startsWith("request-"))
            db.update("update class_requests set class_id=? where id=? and class_id=?", target, rowId(student), classId);
        if (key.startsWith("enrollment-")) {
            db.update("update class_students set class_id=? where id=?", target, rowId(student));
        } else if (student.accountId() != null) {
            int changed = db.update("update class_students set class_id=? where request_id=?", target, rowId(student));
            if (changed == 0)
                db.update("insert into class_students(class_id,user_id,request_id) values(?,?,?)",
                        target, student.accountId(), rowId(student));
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
        else
            db.update("delete from class_students where id=? and class_id=?", rowId(student), classId);
        releaseSeat(classId);
    }

    private void releaseSeat(long classId) {
        db.update("update classes set enrolled_students=greatest(0,enrolled_students-1) where id=?", classId);
    }
}