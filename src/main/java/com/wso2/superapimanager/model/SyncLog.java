package com.wso2.superapimanager.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "sync_logs")
public class SyncLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDateTime timestamp = LocalDateTime.now();

    /** HTTP method: GET, POST */
    private String httpMethod;

    @Column(length = 2000)
    private String url;

    private Integer statusCode;

    /** INFO, ERROR, WARN */
    @Column(nullable = false)
    private String level = "INFO";

    @Column(length = 5000)
    private String message;

    @Column(length = 10000)
    private String responseBody;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id")
    private Environment environment;

    private Long durationMs;
}
