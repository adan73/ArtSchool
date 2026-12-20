package com.artschool.backend.controller;

import com.artschool.backend.service.AccountMail;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;

@RestController
@RequestMapping("/api/auth")
public class AccountLinksController {
    private final AccountMail mail;
    public AccountLinksController(AccountMail mail) { this.mail = mail; }
    public record Input(String email, String token, String password) {}

    @PostMapping("/{action:reset|verify}/request")
    public ResponseEntity<Void> request(@PathVariable String action, @RequestBody Input input) {
        if (input.email()!=null && input.email().length()<=255)
            mail.queue(input.email().strip(), action.equals("reset"));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/{action:reset|verify}/complete")
    public ResponseEntity<Void> complete(@PathVariable String action, @RequestBody Input input) {
        return mail.consume(input.token(), action.equals("reset"), input.password())
                ? ResponseEntity.noContent().build() : ResponseEntity.badRequest().build();
    }
}