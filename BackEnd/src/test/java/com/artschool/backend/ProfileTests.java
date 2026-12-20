package com.artschool.backend;

import com.artschool.backend.controller.AuthController;
import com.artschool.backend.controller.AuthController.ProfileUpdate;
import com.artschool.backend.model.User;
import com.artschool.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import java.util.Optional;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class ProfileTests {
    @Test
    void updateRequiresSessionAndProtectsLoginEmail() {
        UserRepository users = mock(UserRepository.class);
        AuthController auth = new AuthController(users, mock(com.artschool.backend.service.BrowserLogins.class), mock(com.artschool.backend.service.AccountMail.class));
        User user = new User();
        user.setUsername("old");
        user.setEmail("old@example.org");
        user.setPasswordHash(new BCryptPasswordEncoder().encode("example-password"));
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(users.saveAndFlush(user)).thenReturn(user);

        ProfileUpdate edit = new ProfileUpdate("new", "new@example.org", " Amy ", "Lee", null, null);
        assertEquals(401, auth.updateProfile(null, edit).getStatusCode().value());
        assertEquals(403, auth.updateProfile(7L, edit).getStatusCode().value());
        when(users.existsByUsernameIgnoreCase("taken")).thenReturn(true);
        ProfileUpdate taken = new ProfileUpdate("taken", user.getEmail(), "", "", null, null);
        assertEquals(409, auth.updateProfile(7L, taken).getStatusCode().value());
        verify(users, never()).saveAndFlush(any());

        ProfileUpdate valid = new ProfileUpdate("new", "NEW@example.org", " Amy ", "Lee", "example-password", null);
        assertEquals(200, auth.updateProfile(7L, valid).getStatusCode().value());
        verify(users).saveAndFlush(user);
        assertEquals("Amy", user.getFirstName());
        assertEquals("new@example.org", user.getEmail());
        assertEquals("new", user.getUsername());
    }
}