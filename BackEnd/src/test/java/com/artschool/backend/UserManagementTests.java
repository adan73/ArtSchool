package com.artschool.backend;

import com.artschool.backend.controller.UserManagementController;
import com.artschool.backend.controller.UserManagementController.*;
import com.artschool.backend.controller.AccountController;
import com.artschool.backend.service.BrowserLogins;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Sql("/class_students.sql")
@Transactional
class UserManagementTests {
    @Autowired JdbcTemplate db;
    @Autowired UserManagementController admin;
    @Autowired AccountController accounts;
    @Autowired BrowserLogins logins;
    private final MockHttpSession session = new MockHttpSession();

    void setup() {
        String hash = new BCryptPasswordEncoder().encode("sample-password");
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values
            (951,'lead','lead@test.invalid',?,true,current_timestamp,current_timestamp),
            (952,'helper','helper@test.invalid',?,true,current_timestamp,current_timestamp),
            (953,'parent','parent@test.invalid',?,false,current_timestamp,current_timestamp)
            """,hash,hash,hash);
        new OwnerSetup(db,"parent").run(null);
        new OwnerSetup(db,"lead").run(null);
        new OwnerSetup(db,"helper").run(null);
        assertEquals(java.util.List.of(951L), db.queryForList("select id from users where is_owner=true",Long.class));
        session.setAttribute("userId",951L);
    }

    private void change(Action action) {
        admin.change(session,953,new Change(action,"parent","sample-password"));
    }

    @Test void multipleOwnersAreProtected() {
        setup();
        assertThrows(ResponseStatusException.class, () -> change(Action.MAKE_OWNER));
        var promotion = new Change(Action.MAKE_OWNER,"helper","sample-password");
        assertThrows(ResponseStatusException.class, () -> admin.change(session,952,
                new Change(Action.MAKE_OWNER,"helper","wrong")));
        admin.change(session,952,new Change(Action.SUSPEND,"helper","sample-password"));
        assertThrows(ResponseStatusException.class, () -> admin.change(session,952,promotion));
        admin.change(session,952,new Change(Action.REACTIVATE,"helper","sample-password"));
        admin.change(session,952,promotion);
        for (long actor : new long[]{951,952}) {
            session.setAttribute("userId",actor);
            assertTrue(admin.directory(session).canManage());
            long other = actor==951 ? 952 : 951;
            for (Action action : Action.values()) {
                assertThrows(ResponseStatusException.class, () -> admin.change(session,other,
                    new Change(action,other==951 ? "lead" : "helper","sample-password")));
            }
            assertThrows(ResponseStatusException.class, () -> accounts.delete(session,
                new AccountController.Confirmation("sample-password")));
        }
        change(Action.PROMOTE);
        assertTrue(db.queryForObject("select is_host from users where id=953", Boolean.class));
    }

    @Test void existingOwnerConstraintIsRemovedWithoutAffectingUsername() {
        var source = new org.springframework.jdbc.datasource.SingleConnectionDataSource(
                "jdbc:h2:mem:ownerMigration;MODE=PostgreSQL","sa","",true);
        try {
            var legacy = new JdbcTemplate(source);
            legacy.execute("create table users(id bigint primary key, username varchar unique, is_owner boolean unique)");
            legacy.update("insert into users values(1,'one',true)");
            new OwnerSetup(legacy,"").run(null);
            new OwnerSetup(legacy,"").run(null);
            legacy.update("insert into users values(2,'two',true)");
            assertEquals(2, legacy.queryForObject("select count(*) from users where is_owner", Integer.class));
            assertThrows(org.springframework.dao.DuplicateKeyException.class,
                    () -> legacy.update("insert into users values(3,'two',null)"));
        } finally { source.destroy(); }
    }

    @Test void permissionsAndRoleChanges() {
        setup();
        assertTrue(admin.directory(session).canManage());
        assertThrows(ResponseStatusException.class,()->admin.directory(new MockHttpSession()));
        assertThrows(ResponseStatusException.class,()->admin.change(session,951,new Change(Action.DEMOTE,"lead","sample-password")));
        assertThrows(ResponseStatusException.class,()->accounts.delete(session,new AccountController.Confirmation("sample-password")));
        assertThrows(ResponseStatusException.class,()->admin.change(session,953,new Change(Action.DELETE,"parent","wrong")));
        session.setAttribute("userId",952L);
        assertFalse(admin.directory(session).canManage());
        for (Action action : Action.values()) assertThrows(ResponseStatusException.class,()->change(action));
        session.setAttribute("userId",953L);
        assertThrows(ResponseStatusException.class,()->admin.directory(session));
        session.setAttribute("userId",951L);
        change(Action.PROMOTE);
        assertTrue(db.queryForObject("select is_host from users where id=953",Boolean.class));
        change(Action.DEMOTE);
        assertFalse(db.queryForObject("select is_host from users where id=953",Boolean.class));
    }

    @Test void suspendPreservesSeatsAndDeleteReleasesThem() {
        setup();
        db.update("insert into classes(id,name,max_students,enrolled_students) values(956,'Drawing',10,1)");
        db.update("insert into class_students(user_id,class_id) values(953,956)");
        var req = new MockHttpServletRequest();
        var res = new MockHttpServletResponse();
        logins.issue(953,req,res);
        req.setCookies(res.getCookies());
        assertEquals(953L,logins.lookup(req,res));
        change(Action.SUSPEND);
        assertNull(logins.lookup(req,res));
        assertThrows(ResponseStatusException.class,()->logins.issue(953,req,res));
        assertEquals(1,admin.classes(session,953).size());
        change(Action.REACTIVATE);
        assertNull(logins.lookup(req,res));
        change(Action.DELETE);
        assertEquals(0,db.queryForObject("select enrolled_students from classes where id=956",Integer.class));
        assertEquals(0,db.queryForObject("select count(*) from users where id=953",Integer.class));
    }
}