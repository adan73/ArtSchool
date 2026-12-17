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

    @Test void liveSample() throws Exception {
        org.junit.jupiter.api.Assumptions.assumeTrue(Boolean.getBoolean("testGoogle"));
        var client = new GoogleTranslator(new tools.jackson.databind.ObjectMapper());
        var value = client.translate(List.of("Welcome to art school")).get(0);
        assertTrue(value.codePoints().anyMatch(c -> c >= 1536 && c <= 1791));
    }
}