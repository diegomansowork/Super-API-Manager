package com.wso2.superapimanager.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "environments")
public class Environment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    @Column(nullable = false, unique = true)
    private String name;

    @NotBlank
    @Column(nullable = false)
    private String host;

    @Column(nullable = false)
    private int port = 9443;

    @NotBlank
    private String clientId;

    @NotBlank
    private String clientSecret;

    /**
     * Authentication grant type: CLIENT_CREDENTIALS (default) or PASSWORD_GRANT.
     * PASSWORD_GRANT uses adminUsername + adminPassword alongside clientId/clientSecret.
     */
    @Column(nullable = false)
    private String authType = "CLIENT_CREDENTIALS";

    /** Admin username, required when authType is PASSWORD_GRANT */
    private String adminUsername;

    /** Admin password, required when authType is PASSWORD_GRANT */
    private String adminPassword;

    /** Publisher REST API version: v2, v3, v4 */
    @Column(nullable = false)
    private String apiVersion = "v4";

    /** Human-readable APIM version label, e.g. "4.2.0" */
    private String apimVersion;

    /** Whether to skip SSL certificate verification */
    @Column(nullable = false)
    private boolean sslVerificationDisabled = true;

    /** Whether this is the currently active environment */
    @Column(nullable = false)
    private boolean active = false;

    private LocalDateTime lastSyncAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
