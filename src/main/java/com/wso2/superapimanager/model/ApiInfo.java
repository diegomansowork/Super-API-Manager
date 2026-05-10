package com.wso2.superapimanager.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;
import java.util.List;

@Data
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Entity
@Table(name = "api_info",
        uniqueConstraints = @UniqueConstraint(columnNames = {"apim_id", "environment_id"}))
public class ApiInfo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** WSO2 APIM internal UUID */
    @Column(nullable = false)
    private String apimId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String version;

    private String context;

    /** Lifecycle state: CREATED, PUBLISHED, DEPRECATED, RETIRED, BLOCKED, PROTOTYPED */
    private String lifeCycleStatus;

    private String throttlingPolicy;

    @Column(length = 2000)
    private String productionEndpoint;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    private Environment environment;

    @OneToMany(mappedBy = "apiInfo", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<GatewayDeployment> deployments;

    private LocalDateTime syncedAt = LocalDateTime.now();
}
