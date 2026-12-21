package com.artschool.backend;

import com.artschool.backend.controller.HomeController;
import com.artschool.backend.controller.HomeController.*;
import com.artschool.backend.model.User;
import com.artschool.backend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@Transactional
class HomeControllerTests {
    @org.springframework.beans.factory.annotation.Autowired
    com.artschool.backend.controller.NewsController newsController;

    @org.junit.jupiter.api.Test
    void savingNewsKeepsPublicationDateAndRecordsEditTime() {
        var post = newsController.createNews("Original story", "First version of this story", null);
        var published = post.getCreatedAt();
        var changed = newsController.updateNews(post.getId(), "Original story", "Updated version of this story", null, null);
        org.junit.jupiter.api.Assertions.assertEquals(published, changed.getCreatedAt());
        org.junit.jupiter.api.Assertions.assertNotNull(changed.getUpdatedAt());
    }

    @Autowired HomeController home;
    @Autowired EntityManager db;
    @MockitoBean UserRepository users;

    @Test
    void hostCanPublishAndReplaceSlide() {
        User user = mock(User.class);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        String png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
        Slide slide = new Slide("data:image/png;base64," + png, "Art", "", "Explore", "/classes");
        Settings input = new Settings(List.of(slide), "Classes", "Text", "Visit", "Join", "Hello",
                List.of("shop"), List.of(2L), List.of(), null, 5L, null, null);
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> home.save(null, input)).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> home.save(1L, input)).getStatusCode().value());
        when(user.isHost()).thenReturn(true);
        Settings saved = home.save(1L, input);
        db.flush();
        db.clear();
        assertEquals(saved, home.get().getBody());
        UUID key = UUID.fromString(saved.slides().get(0).image().substring("/api/home/images/".length()));
        assertArrayEquals(Base64.getDecoder().decode(png), home.image(key).getBody());
        Settings withPhoto = new Settings(saved.slides(), "Classes", "Text", "Visit", "Join", "",
                List.of(), List.of(), List.of(), 12L, null, null, slide.image());
        Settings published = home.save(1L, withPhoto);
        assertNull(published.painting());
        UUID photo = UUID.fromString(published.classImage().substring("/api/home/images/".length()));
        home.save(1L, published);
        db.flush();
        db.clear();
        assertEquals(published, home.get().getBody());
        assertArrayEquals(Base64.getDecoder().decode(png), home.image(photo).getBody());
        home.save(1L, input);
        db.flush();
        db.clear();
        assertEquals(404, home.image(photo).getStatusCode().value());
        assertEquals(404, home.image(key).getStatusCode().value());
    }
}