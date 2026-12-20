package com.artschool.backend;

import com.artschool.backend.controller.*;
import com.artschool.backend.service.AccountMail;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.method.HandlerMethod;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class LaunchTests {
    @Autowired JdbcTemplate db;
    @Autowired HostAccess guard;
    @Autowired DashboardController dashboard;

    @Test void permissions() throws Exception {
        var method = new HandlerMethod(dashboard, DashboardController.class.getMethod("summary"));
        var req = new MockHttpServletRequest("GET","/api/host/summary");
        assertFalse(guard.preHandle(req,new MockHttpServletResponse(),method));
        db.update("insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values(720,'sample','sample@test.example','hash',false,current_timestamp,current_timestamp)");
        req.getSession().setAttribute("userId",720L);
        assertFalse(guard.preHandle(req,new MockHttpServletResponse(),method));
        req.getSession().setAttribute("userId",721L);
        db.update("insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values(721,'studio','studio@test.example','hash',true,current_timestamp,current_timestamp)");
        assertTrue(guard.preHandle(req,new MockHttpServletResponse(),method));
        assertNotNull(dashboard.summary());
    }

    @Test void singleUseLinks() {
        db.update("insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values(720,'sample','sample@test.example','hash',false,current_timestamp,current_timestamp)");
        for (boolean reset : new boolean[]{false,true}) {
            var sender = mock(JavaMailSender.class);
            var links = new AccountMail(sender,db,"https://example.org","mail@test.example");
            links.queue("sample@test.example",reset);
            links.queue("sample@test.example",reset);
            var capture = org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
            verify(sender).send(capture.capture());
            String token = capture.getValue().getText().split("#")[1].substring(0,64);
            assertTrue(links.consume(token,reset,"testPassword"));
            assertFalse(links.consume(token,reset,"testPassword"));
            assertTrue(db.queryForObject("select email_verified from users where id=720",Boolean.class));
        }
    }
}