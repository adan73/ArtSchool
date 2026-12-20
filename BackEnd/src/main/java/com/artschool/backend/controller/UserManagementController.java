package com.artschool.backend.controller;

import jakarta.servlet.http.HttpSession;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/host/users")
public class UserManagementController {
    private final JdbcTemplate db;
    private final AccountController accounts;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    public UserManagementController(JdbcTemplate db, AccountController accounts) {
        this.db = db;
        this.accounts = accounts;
    }

    public record Entry(long id, String username, String name, String email, String role,
                        boolean verified, boolean suspended, OffsetDateTime joined) {}
    public record Directory(long viewer, boolean canManage, List<Entry> users) {}
    public record Enrollment(String name, String status) {}
    public enum Action { MAKE_OWNER, PROMOTE, DEMOTE, SUSPEND, REACTIVATE, DELETE }
    public record Change(Action action, String username, String password) {}
    private record Actor(long id, boolean owner, String hash) {}

    private Actor requireHost(HttpSession session, boolean lock) {
        if (!(session.getAttribute("userId") instanceof Long id))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return db.query("""
            select is_owner, password_hash from users
            where id=? and is_host=true and suspended is not true
            """ + (lock ? " for update" : ""), (rs,i) ->
                new Actor(id,rs.getBoolean(1),rs.getString(2)),id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
    }

    @GetMapping
    public Directory directory(HttpSession session) {
        var actor = requireHost(session,false);
        List<Entry> users = db.query("""
            select id,username,trim(concat(first_name,' ',last_name)),email,
                case when is_owner then 'OWNER' when is_host then 'HOST' else 'MEMBER' end,
                email_verified,suspended,created_at
            from users order by lower(username),id
            """, (r,i) -> new Entry(r.getLong(1),r.getString(2),r.getString(3),r.getString(4),
                r.getString(5),r.getBoolean(6),r.getBoolean(7),r.getObject(8,OffsetDateTime.class)));
        return new Directory(actor.id(),actor.owner(),users);
    }

    @GetMapping("/{id}/classes")
    public List<Enrollment> classes(HttpSession session, @PathVariable long id) {
        requireHost(session,false);
        return db.query("""
            select c.name,r.status from class_requests r join classes c on c.id=r.class_id
            where r.account_id=?
            union all
            select c.name,'ACCEPTED' from class_students s join classes c on c.id=s.class_id
            where s.user_id=? and s.request_id is null order by 1
            """, (rs,i) -> new Enrollment(rs.getString(1),rs.getString(2)),id,id);
    }

    @PostMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(HttpSession session, @PathVariable long id, @RequestBody Change input) {
        var actor = requireHost(session,true);
        if (!actor.owner() || actor.id()==id)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (input.action()==null || input.username()==null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if (input.password()==null || !passwords.matches(input.password(),actor.hash()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);

        var target = db.query("""
            select username,is_owner,is_host,suspended from users where id=? for update
            """, (r,i) -> new Target(r.getString(1),r.getBoolean(2),r.getBoolean(3),r.getBoolean(4)), id)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (target.owner()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (!target.username().equals(input.username())) throw new ResponseStatusException(HttpStatus.CONFLICT);
        switch (input.action()) {
            case MAKE_OWNER -> {
                if (!target.host() || target.suspended()) throw new ResponseStatusException(HttpStatus.CONFLICT);
                db.update("update users set is_owner=true where id=?",id);
            }
            case PROMOTE, DEMOTE -> {
                boolean promote = input.action()==Action.PROMOTE;
                if (target.host()==promote || (promote && target.suspended()))
                    throw new ResponseStatusException(HttpStatus.CONFLICT);
                db.update("update users set is_host=? where id=?",promote,id);
            }
            case SUSPEND, REACTIVATE -> {
                boolean suspend = input.action()==Action.SUSPEND;
                if (target.suspended()==suspend) throw new ResponseStatusException(HttpStatus.CONFLICT);
                db.update("update users set suspended=? where id=?",suspend,id);
            }
            case DELETE -> accounts.deleteLockedAccount(id);
        }
        // A previously issued browser login must never inherit new privileges.
        db.update("delete from browser_logins where user_id=?",id);
    }

    private record Target(String username, boolean owner, boolean host, boolean suspended) {}
}