package com.artschool.backend;

import com.artschool.backend.service.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties="spring.task.scheduling.enabled=false")
@Transactional
class TranslationTests {
    @Autowired PublicTranslations translations;
    @Autowired JdbcTemplate db;
    @MockitoBean GoogleTranslator google;

    @Test void cachesAndUpdatesPublicText() throws Exception {
        db.update("insert into news(title, details, created_at) values ('First','Body',current_timestamp)");
        when(google.enabled()).thenReturn(true);
        when(google.translate(anyList())).thenAnswer(call ->
            call.<List<String>>getArgument(0).stream().map(s -> "ar-" + s).toList());
        translations.refresh();
        assertEquals("ar-First", translations.snapshot().get("First"));
        translations.refresh();
        verify(google, times(1)).translate(anyList());
        db.update("update news set title='Second' where title='First'");
        translations.refresh();
        verify(google).translate(List.of("Second"));
        assertFalse(translations.snapshot().containsKey("First"));
        assertEquals("ar-Second", translations.snapshot().get("Second"));
    }

    @Test void publicContentAndCachedTranslationsSurviveMissingCredentials() throws Exception {
        db.update("insert into news(title,details,created_at) values ('News title','News story',current_timestamp)");
        db.update("insert into events(title,details,event_date) values ('Open studio','Event details',current_date)");
        db.update("insert into classes(name,description,max_students,enrolled_students) values ('Painting','Class description',10,0)");
        db.update("insert into home_settings(id,content) values (1,?)", """
                {"heading":"Find a class4","description":"Homepage description4","explore":"Explore classes4",
                 "signup":"Join now","announcement":"Welcome","hidden":[],"artists":[],"products":[],
                 "slides":[{"title":"Workshop","description":"Slide text","buttonText":"View workshop","link":"/classes"}]}
                """);
        when(google.enabled()).thenReturn(true);
        when(google.translate(anyList())).thenAnswer(call ->
                call.<List<String>>getArgument(0).stream().map(s -> "ar-" + s).toList());
        translations.refresh();
        var expected = List.of("News title","News story","Open studio","Event details","Painting","Class description",
                "Find a class4","Homepage description4","Explore classes4","Join now","Welcome","Workshop","Slide text","View workshop");
        for (String text : expected) assertEquals("ar-" + text, translations.snapshot().get(text), text);
        when(google.enabled()).thenReturn(false);
        db.update("update news set title='Untranslated' where title='News title'");
        translations.refresh();
        assertFalse(translations.snapshot().containsKey("News title"));
        assertEquals("ar-News story", translations.snapshot().get("News story"));
        verify(google,times(1)).translate(anyList());
    }

    @Test void liveSample() throws Exception {
        org.junit.jupiter.api.Assumptions.assumeTrue(Boolean.getBoolean("testGoogle"));
        var client = new GoogleTranslator(new tools.jackson.databind.ObjectMapper());
        var value = client.translate(List.of("Welcome to art school")).get(0);
        assertTrue(value.codePoints().anyMatch(c -> c >= 1536 && c <= 1791));
    }
}