package com.artschool.backend;

import com.artschool.backend.controller.ExhibitionController;
import com.artschool.backend.controller.ExhibitionController.ExhibitionResponse;
import com.artschool.backend.model.User;
import com.artschool.backend.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.*;
import org.springframework.transaction.support.TransactionTemplate;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class ExhibitionTests {
    @Autowired com.artschool.backend.service.BookStorage storage;
    @Autowired ExhibitionRepository books;
    @Autowired TransactionTemplate transaction;

    @Test void manageBook(@TempDir Path temp) throws Exception {
        var users = mock(UserRepository.class);
        var art = mock(StudentArtworkRepository.class);
        var host = mock(User.class);
        when(host.isHost()).thenReturn(true);
        when(users.findById(42L)).thenReturn(Optional.of(host));
        var api = new ExhibitionController(books, users, art, storage);
        org.springframework.test.util.ReflectionTestUtils.setField(api,"uploadDirectory",temp);
        var req = new MockHttpServletRequest();
        var file = new MockMultipartFile("file","a.pdf","application/pdf","%PDF-sample".getBytes());
        assertEquals(403,api.deleteBook(1L,req).getStatusCode().value());
        assertEquals(403,api.editExhibition(1L,2025,"Title","",null,req).getStatusCode().value());
        req.getSession().setAttribute("userId",42L);
        var created = transaction.execute(s -> (ExhibitionResponse) api.uploadExhibition(2025,"First","Intro",file,req).getBody());
        Long id = created.id();
        var first = temp.resolve(books.findById(id).orElseThrow().getPdfPath());
        assertTrue(Files.exists(first));
        Files.delete(first);
        assertArrayEquals(file.getBytes(), api.getPdf(id).getBody().getContentAsByteArray());
        // Simulate a legacy exhibition whose PDF exists only on its original machine.
        storage.remove(first.getFileName().toString());
        byte[] largeBook = Arrays.copyOf(file.getBytes(), 4 * 1024 * 1024 + 123);
        largeBook[largeBook.length - 1] = 42;
        Files.write(first, largeBook);
        storage.importExisting(temp);
        Files.delete(first);
        assertArrayEquals(largeBook, api.getPdf(id).getBody().getContentAsByteArray());
        var edited = transaction.execute(s -> (ExhibitionResponse)api.editExhibition(id,2026,"New","Updated",null,req).getBody());
        assertEquals("Updated",edited.description());
        assertEquals(created.pdfUrl(), edited.pdfUrl());
        transaction.executeWithoutResult(s -> {
            api.editExhibition(id,2026,"Rollback","",file,req);
            s.setRollbackOnly();
        });
        assertTrue(Files.exists(first));
        var replacement = transaction.execute(s -> (ExhibitionResponse)api.editExhibition(id,2026,"New","",file,req).getBody());
        assertNotEquals(created.pdfUrl(),replacement.pdfUrl());
        assertFalse(Files.exists(first));
        assertFalse(storage.restore(first));
        var second = temp.resolve(books.findById(id).orElseThrow().getPdfPath());
        var artwork = mock(com.artschool.backend.model.StudentArtwork.class, RETURNS_DEEP_STUBS);
        when(art.findByExhibitionId(id)).thenReturn(List.of(artwork),List.of(artwork),List.of());
        transaction.executeWithoutResult(s -> api.deleteBook(id,req));
        assertTrue(books.findById(id).orElseThrow().getPdfPath().isBlank());
        assertFalse(storage.restore(second));
        assertEquals(404,api.getPdf(id).getStatusCode().value());
        transaction.executeWithoutResult(s -> api.deleteBook(id,req));
        assertFalse(books.existsById(id));
        try (var files = Files.list(temp)) { assertEquals(0,files.count()); }
    }
}