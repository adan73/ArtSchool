package com.artschool.backend;

import com.artschool.backend.controller.AccountController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

import com.artschool.backend.controller.ClassRequestController;
import com.artschool.backend.service.ClassRequestEmailService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;

@SpringBootTest
@Sql("/class_students.sql")
@Transactional
class AccountTests {
    @Autowired JdbcTemplate db;
    @Autowired AccountController accounts;

    @Autowired ClassRequestController requests;
    @MockitoBean ClassRequestEmailService mail;

    @Autowired com.artschool.backend.controller.ClassRosterController roster;

    @Test
    void threeSiblingsHaveIndependentSeats() {
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values
            (82,'alex','alex@test.org','unused',false,current_timestamp,current_timestamp),
            (83,'host','host@test.org','unused',true,current_timestamp,current_timestamp)
            """);
        db.update("insert into classes(id,name,max_students,enrolled_students) values (92,'Drawing',3,0),(93,'Clay',3,0)");
        MockHttpSession parent = new MockHttpSession();
        parent.setAttribute("userId", 82L);
        MockHttpSession host = new MockHttpSession();
        host.setAttribute("userId", 83L);
        for (String name : new String[]{"Amy","Sam","Jo"}) {
            requests.submit(92L, 82L, new ClassRequestController.SubmitRequest(name, null, 8, "123", "alex@test.org", ""));
        }
        var pending = accounts.list(parent);
        assertEquals(3, pending.size());
        for (var row : pending) {
            requests.updateStatus(83L, 92L, row.id(), new ClassRequestController.StatusRequest("ACCEPTED", null));
        }
        entityManager.flush();
        assertEquals(3, accounts.list(parent).size());
        assertEquals(3, roster.list(host,92).size());
        assertEquals(3, db.queryForObject("select enrolled_students from classes where id=92",Integer.class));
        accounts.cancel(parent, pending.get(0).id());
        assertEquals(2, db.queryForObject("select count(*) from class_students where class_id=92",Integer.class));
        String key = "request-" + pending.get(1).id();
        roster.move(host,92,key,new com.artschool.backend.controller.ClassRosterController.Transfer(93));
        assertEquals(1, roster.list(host,92).size());
        assertEquals(1, roster.list(host,93).size());
        roster.remove(host,93,key);
        assertEquals(1, accounts.list(parent).size());
        assertEquals(pending.get(2).fullName(),accounts.list(parent).get(0).fullName());
        assertEquals(1, db.queryForObject("select enrolled_students from classes where id=92",Integer.class));
        assertEquals(0, db.queryForObject("select enrolled_students from classes where id=93",Integer.class));
    }

    @Test
    void signedInRegistrationFollowsHostApproval() {
        db.update("""
            insert into users(id, username, email, password_hash, is_host, created_at, updated_at) values
            (82,'alex','alex@test.org','unused',false,current_timestamp,current_timestamp),
            (83,'host','host@test.org','unused',true,current_timestamp,current_timestamp)
            """);
        db.update("insert into classes(id,name,max_students,enrolled_students) values (92,'Drawing',10,0)");
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("userId", 82L);
        var form = new ClassRequestController.SubmitRequest("Sam Lee", 13, 8, "123", "alex@test.org", "");
        var request = requests.submit(92L, 82L, form).getBody();
        assertEquals(8, request.grade());
        assertEquals(13, request.age());
        assertEquals(13, db.queryForObject("select age from class_requests where id=?", Integer.class, request.id()));
        assertEquals(8, db.queryForObject("select grade from class_requests where id=?", Integer.class, request.id()));
        assertEquals("alex", request.username());
        assertEquals("PENDING", accounts.list(session).get(0).status());
        assertEquals(0, db.queryForObject("select count(*) from class_students", Integer.class));
        requests.updateStatus(83L, 92L, request.id(), new ClassRequestController.StatusRequest("ACCEPTED", null));
        entityManager.flush();
        var rows = accounts.list(session);
        assertEquals(1, rows.size());
        assertEquals("Sam Lee", rows.get(0).fullName());
        assertEquals("alex", rows.get(0).username());
        assertEquals("Drawing", rows.get(0).className());
        assertNotNull(rows.get(0).enrolledAt());
        accounts.cancel(session, request.id());
        assertTrue(accounts.list(session).isEmpty());
        assertEquals(0, db.queryForObject("select enrolled_students from classes where id=92", Integer.class));
        db.update("insert into class_students(user_id,class_id) values (82,92)");
        var standalone = accounts.list(session).get(0);
        assertTrue(standalone.enrollmentOnly());
        accounts.cancelEnrollment(session, standalone.id());
        assertTrue(accounts.list(session).isEmpty());
    }

    @Autowired jakarta.persistence.EntityManager entityManager;

    @Test
    void onlyOwnerCanCancelAndDelete() {
        MockHttpSession session = new MockHttpSession();
        db.update("insert into users(id, username, email, password_hash, is_host, created_at, updated_at) values (81,'amy','amy@test.org',?,false,current_timestamp,current_timestamp)",
                new BCryptPasswordEncoder().encode("sample123"));
        db.update("insert into classes(id, name, max_students, enrolled_students) values (91,'Clay',10,1)");
        for (String status : new String[]{"ACCEPTED","PENDING"})
            db.update("insert into class_requests(account_id,class_id,full_name,age,email,phone,status,created_at) values(81,91,'Amy',24,'amy@test.org','123',?,current_timestamp)", status);
        session.setAttribute("userId", 81L);
        long request = accounts.list(session).stream().filter(r -> r.status().equals("ACCEPTED")).findFirst().orElseThrow().id();
        session.setAttribute("userId", 82L);
        assertTrue(accounts.list(session).isEmpty());
        assertThrows(ResponseStatusException.class, () -> accounts.cancel(session, request));
        session.setAttribute("userId", 81L);
        accounts.cancel(session, request);
        assertEquals(0, db.queryForObject("select enrolled_students from classes where id=91", Integer.class));
        assertThrows(ResponseStatusException.class, () -> accounts.delete(session, new AccountController.Confirmation("wrong")));
        assertEquals(1, accounts.list(session).size());
        accounts.delete(session, new AccountController.Confirmation("sample123"));
        assertTrue(session.isInvalid());
        assertEquals(0, db.queryForObject("select count(*) from class_requests where account_id=81", Integer.class));
        assertEquals(0, db.queryForObject("select count(*) from users where id=81", Integer.class));
    }
}