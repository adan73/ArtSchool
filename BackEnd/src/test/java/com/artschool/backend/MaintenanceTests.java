package com.artschool.backend;

import com.artschool.backend.controller.MaintenanceController;
import com.artschool.backend.repository.SiteAccessRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest
@Transactional
class MaintenanceTests {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired SiteAccessRepository settings;
    @Autowired MaintenanceController controller;

    @Test void privateUntilHostOpensAndClosesAgain() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).build();
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values
              (801,'studio801','studio801@test.example','hash',true,current_timestamp,current_timestamp),
              (802,'guest802','guest802@test.example','hash',false,current_timestamp,current_timestamp)
            """);
        assertTrue(settings.closed());
        assertFalse(controller.status(null).getBody().host());
        assertTrue(controller.status(801L).getBody().host());
        assertEquals(200,mvc.perform(get("/api/maintenance")).andReturn().getResponse().getStatus());
        for (String url : new String[]{"/api/news","/api/Artists","/api/host/summary","/api/translations/ar","/api/exhibitions/1/pdf"}) {
            assertNotEquals(200,mvc.perform(get(url)).andReturn().getResponse().getStatus());
        }
        assertEquals(503,mvc.perform(get("/api/classes").sessionAttr("userId",802L)).andReturn().getResponse().getStatus());
        assertEquals(503,mvc.perform(post("/api/classes/1/requests")).andReturn().getResponse().getStatus());
        assertEquals(503,mvc.perform(post("/api/auth/register")).andReturn().getResponse().getStatus());
        assertEquals(401,mvc.perform(post("/api/auth/login").contentType("application/json").content("{}")).andReturn().getResponse().getStatus());
        assertEquals(200,mvc.perform(get("/api/classes").sessionAttr("userId",801L)).andReturn().getResponse().getStatus());
        for(long id : new long[]{802,801}) {
            var result = mvc.perform(put("/api/maintenance").sessionAttr("userId",id)
                    .contentType("application/json").content("{\"maintenance\":false}")).andReturn();
            assertEquals(id==802?403:200,result.getResponse().getStatus());
            assertEquals(id==802,settings.closed());
        }
        assertEquals(200,mvc.perform(get("/api/classes")).andReturn().getResponse().getStatus());
        assertEquals(403,mvc.perform(put("/api/maintenance").contentType("application/json")
                .content("{\"maintenance\":true}")).andReturn().getResponse().getStatus());
        assertEquals(200,mvc.perform(put("/api/maintenance").sessionAttr("userId",801L)
                .contentType("application/json").content("{\"maintenance\":true}")).andReturn().getResponse().getStatus());
        assertEquals(503,mvc.perform(get("/api/news")).andReturn().getResponse().getStatus());
    }
}