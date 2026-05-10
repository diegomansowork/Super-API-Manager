package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.service.EnvironmentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/environments")
public class EnvironmentController {

    private final EnvironmentService environmentService;

    public EnvironmentController(EnvironmentService environmentService) {
        this.environmentService = environmentService;
    }

    @GetMapping
    public List<Environment> list() {
        return environmentService.findAll();
    }

    @GetMapping("/active")
    public ResponseEntity<Environment> active() {
        try {
            return ResponseEntity.ok(environmentService.findActive());
        } catch (RuntimeException e) {
            return ResponseEntity.noContent().build();
        }
    }

    @GetMapping("/{id}")
    public Environment get(@PathVariable Long id) {
        return environmentService.findById(id);
    }

    @PostMapping
    public Environment create(@Valid @RequestBody Environment env) {
        env.setId(null);
        return environmentService.save(env);
    }

    @PutMapping("/{id}")
    public Environment update(@PathVariable Long id, @Valid @RequestBody Environment env) {
        env.setId(id);
        return environmentService.save(env);
    }

    @PostMapping("/{id}/activate")
    public Environment activate(@PathVariable Long id) {
        return environmentService.setActive(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        environmentService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/apim-versions")
    public List<String> apimVersions() {
        return environmentService.supportedApimVersions();
    }
}
