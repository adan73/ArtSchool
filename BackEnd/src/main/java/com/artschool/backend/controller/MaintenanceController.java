package com.artschool.backend.controller;

import com.artschool.backend.model.SiteAccess;
import com.artschool.backend.repository.SiteAccessRepository;
import com.artschool.backend.repository.UserRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/maintenance")
public class MaintenanceController {
    private final SiteAccessRepository settings;
    private final UserRepository users;

    public MaintenanceController(SiteAccessRepository settings, UserRepository users) {
        this.settings = settings;
        this.users = users;
    }

    public record Status(boolean maintenance, boolean host) {}
    public record Change(Boolean maintenance) {}

    @GetMapping
    public ResponseEntity<Status> status(@SessionAttribute(value="userId", required=false) Long id) {
        boolean host = id != null && users.findById(id).map(user -> user.isHost()).orElse(false);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Status(settings.closed(),host));
    }

    @PutMapping
    public ResponseEntity<Status> change(@SessionAttribute(value="userId", required=false) Long id,
                                         @RequestBody Change input) {
        if (id == null || !users.findById(id).map(user -> user.isHost()).orElse(false))
            return ResponseEntity.status(403).build();
        if (input.maintenance() == null) return ResponseEntity.badRequest().build();
        var saved = settings.saveAndFlush(new SiteAccess(input.maintenance()));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Status(saved.isMaintenance(), true));
    }
}