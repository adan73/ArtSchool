package com.artschool.backend.service;

import com.artschool.backend.controller.NewsController;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.server.ResponseStatusException;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

@SpringBootTest
@Transactional
class PhotoStoreTests {
    @Autowired PhotoStore photos;
    @Autowired NewsController news;
    @Autowired EntityManager entities;
    @Autowired JdbcTemplate db;
    @Autowired WebApplicationContext context;

    private final byte[] png = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");

    @Test void freshClientsCanReadPersistedPhotos() throws Exception {
        var file = new MockMultipartFile("images","photo.png","image/png",png);
        String article = news.createNews("Painting","Exhibition",List.of(file)).getImages().get(0).getImageUrl();
        var urls = List.of(article, photos.save("events",file), photos.save("Artists",file),
                photos.save("student-artworks",file));
        entities.flush();
        entities.clear();
        db.update("insert into users(id,username,email,password_hash,is_host,created_at,updated_at) values(981,'tester','tester@example.invalid','unused',true,current_timestamp,current_timestamp)");
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        for (String url : urls) {
            for (String client : List.of("desktop","mobile")) {
                var response = mvc.perform(get(url).sessionAttr("userId",981L).header("User-Agent",client))
                        .andReturn().getResponse();
                assertEquals(200,response.getStatus(),url);
                assertEquals("image/png",response.getContentType());
                assertArrayEquals(png,response.getContentAsByteArray());
            }
        }
    }

    @Test void recoverLinkedFilesOnly(@TempDir Path root) throws Exception {
        var post = news.createNews("Old","Old story",null);
        var dir = Files.createDirectories(root.resolve("news"));
        Files.write(dir.resolve("old.png"),png);
        Files.write(dir.resolve("unused.png"),png);
        db.update("insert into news_images(news_id,image_url,image_order) values(?, '/api/news/images/old.png',0)",post.getId());
        photos.importExisting(root);
        photos.importExisting(root);
        Files.delete(dir.resolve("old.png"));
        assertArrayEquals(png,photos.read("news","old.png").getBody());
        assertEquals(404,photos.read("news","unused.png").getStatusCode().value());
    }

    @Test void rejectsNonImages() {
        var fake = new MockMultipartFile("images","wrong.jpg","image/jpeg","not an image at all".getBytes());
        assertThrows(ResponseStatusException.class, () -> photos.save("news",fake));
    }
}
