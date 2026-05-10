package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.service.EnvironmentService;
import com.wso2.superapimanager.service.SyncService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final SyncService syncService;
    private final EnvironmentService environmentService;

    public SyncController(SyncService syncService, EnvironmentService environmentService) {
        this.syncService = syncService;
        this.environmentService = environmentService;
    }

    /** Sync the active environment */
    @PostMapping
    public ResponseEntity<SyncService.SyncResult> syncActive() {
        Environment env = environmentService.findActive();
        return ResponseEntity.ok(syncService.sync(env));
    }

    /** Sync a specific environment by ID */
    @PostMapping("/{id}")
    public ResponseEntity<SyncService.SyncResult> sync(@PathVariable Long id) {
        Environment env = environmentService.findById(id);
        return ResponseEntity.ok(syncService.sync(env));
    }
}
