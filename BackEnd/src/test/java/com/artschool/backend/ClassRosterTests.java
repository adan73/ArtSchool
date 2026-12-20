package com.artschool.backend;

import com.artschool.backend.controller.AccountController;
import com.artschool.backend.controller.ClassRosterController;
import com.artschool.backend.controller.ClassRosterController.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
@Sql("/class_students.sql")
class ClassRosterTests {
    @Autowired JdbcTemplate db;
    @Autowired ClassRosterController roster;
    @Autowired AccountController accounts;
    MockHttpSession host = new MockHttpSession();
    MockHttpSession member = new MockHttpSession();
    Details edit = new Details("Sam Lee", 13, 8, "123", "sam@example.org", "Monday");

    @BeforeEach
    void setup() {
        host.setAttribute("userId", 51L);
        member.setAttribute("userId", 52L);
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values
            (51,'host','host@test.org','unused',true,current_timestamp,current_timestamp),
            (52,'parent','parent@test.org','unused',false,current_timestamp,current_timestamp)
            """);
        db.update("insert into classes(id,name,max_students,enrolled_students) values (11,'Clay',2,1),(12,'Paint',2,0)");
        db.update("insert into class_students(user_id,class_id) values(52,11)");
    }

    @Autowired com.artschool.backend.controller.ClassRequestController requests;

    @Test
    void archivingAnswersKeepsStudentsAndPendingRequests() {
        db.update("""
            insert into class_requests(id,class_id,full_name,age,phone,email,status,created_at) values
            (901,11,'Sam',12,'123','sam@test.org','DECLINED',current_timestamp),
            (902,11,'Lee',12,'123','lee@test.org','ACCEPTED',current_timestamp),
            (903,11,'Max',12,'123','max@test.org','PENDING',current_timestamp)
            """);
        db.update("update classes set enrolled_students=2 where id=11");
        assertThrows(ResponseStatusException.class, () -> requests.archiveRequest(52L,11L,901L,"DECLINED"));
        assertThrows(ResponseStatusException.class, () -> requests.archiveRequest(51L,11L,903L,"PENDING"));
        requests.archiveRequest(51L,11L,901L,"DECLINED");
        requests.archiveRequest(51L,11L,902L,"ACCEPTED");
        assertEquals(1,requests.getAllRequests(51L).size());
        assertEquals(1,requests.getClassRequests(51L,11L).size());
        assertEquals(3,db.queryForObject("select count(*) from class_requests where class_id=11",Integer.class));
        assertEquals(2,roster.list(host,11).size());
        assertEquals(2,count(11));
    }

    @Autowired ClassGradeMigration grades;
    @Autowired com.artschool.backend.repository.ArtClassRepository classes;

    @Test
    void classesLoadWithoutLegacyAgeGroup() {
        db.update("update classes set grade_group='Grades 6-8' where id=11");
        grades.run(null);
        assertEquals("Grades 6-8", classes.findById(11L).orElseThrow().getGradeGroup());
        assertEquals(2,classes.findAll().size());
    }

    int count(int id) {
        return db.queryForObject("select enrolled_students from classes where id=?", Integer.class,id);
    }

    @Test
    void editsMovesAndRemovalsFollowTheStudent() {
        String key = roster.list(host,11).get(0).key();
        roster.edit(host,11,key,edit);
        var students = roster.list(host,11);
        assertEquals(1,students.size());
        key = students.get(0).key();
        assertEquals(8, students.get(0).grade());
        assertEquals(13, students.get(0).age());
        assertEquals("Sam Lee",students.get(0).fullName());
        assertEquals("parent@test.org",db.queryForObject("select email from users where id=52",String.class));
        roster.move(host,11,key,new Transfer(12));
        assertTrue(roster.list(host,11).isEmpty());
        assertEquals(0,count(11));
        assertEquals(1,count(12));
        assertEquals(1,accounts.list(member).size());
        assertEquals("Paint",accounts.list(member).get(0).className());
        roster.edit(host,12,key,new Details("Alex Lee",13,null,"555","alex@test.org",""));
        assertEquals("Alex Lee",accounts.list(member).get(0).fullName());
        roster.remove(host,12,key);
        assertEquals(0,count(12));
        assertTrue(accounts.list(member).isEmpty());
    }

    @Test
    void blocksUnauthorizedAndFullTransfersButAllowsSiblings() {
        String key = roster.list(host,11).get(0).key();
        assertThrows(ResponseStatusException.class,()->roster.list(member,11));
        assertThrows(ResponseStatusException.class,()->roster.remove(member,11,key));
        db.update("update classes set enrolled_students=2 where id=12");
        assertThrows(ResponseStatusException.class,()->roster.move(host,11,key,new Transfer(12)));
        db.update("update classes set enrolled_students=1 where id=12");
        db.update("insert into class_students(user_id,class_id) values(52,12)");
        roster.move(host,11,key,new Transfer(12));
        assertEquals(0,count(11));
        assertEquals(2,count(12));
        assertEquals(2,roster.list(host,12).size());
    }

    @Test
    void guestCanMoveWithoutLinkingAnAccount() {
        db.update("""
            insert into class_requests(class_id,full_name,age,phone,email,status,created_at)
            values (12,'Guest',14,'555','guest@example.org','ACCEPTED',current_timestamp)
            """);
        db.update("update classes set enrolled_students=1 where id=12");
        String key = roster.list(host,12).get(0).key();
        roster.move(host,12,key,new Transfer(11));
        assertEquals(2,count(11));
        assertEquals(1,accounts.list(member).size());
        roster.remove(host,11,key);
        assertEquals(1,count(11));
    }
}