package com.wso2.superapimanager.service;

import com.wso2.superapimanager.model.ProxySettings;
import com.wso2.superapimanager.model.TrustedCertificate;
import com.wso2.superapimanager.repository.ProxySettingsRepository;
import com.wso2.superapimanager.repository.TrustedCertificateRepository;
import io.netty.handler.ssl.SslContext;
import io.netty.handler.ssl.SslContextBuilder;
import io.netty.handler.ssl.util.InsecureTrustManagerFactory;
import io.netty.resolver.DefaultAddressResolverGroup;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import reactor.netty.http.client.HttpClient;
import reactor.netty.transport.ProxyProvider;

import javax.net.ssl.SSLException;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;
import java.io.ByteArrayInputStream;
import java.security.KeyStore;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

@Slf4j
@Service
public class SslContextFactory {

    private final TrustedCertificateRepository certRepo;
    private final ProxySettingsRepository proxyRepo;

    public SslContextFactory(TrustedCertificateRepository certRepo, ProxySettingsRepository proxyRepo) {
        this.certRepo = certRepo;
        this.proxyRepo = proxyRepo;
    }

    /**
     * Returns a fully configured HttpClient with SSL and optional proxy applied.
     * Use this instead of building HttpClient directly in callers.
     */
    public HttpClient buildHttpClient(boolean sslVerificationDisabled) {
        HttpClient client = HttpClient.create()
                .resolver(DefaultAddressResolverGroup.INSTANCE)
                .secure(spec -> spec.sslContext(build(sslVerificationDisabled)));

        ProxySettings proxy = proxyRepo.findById(1L).orElse(null);
        if (proxy != null && proxy.isEnabled()
                && proxy.getHost() != null && !proxy.getHost().isBlank()) {
            int proxyPort = proxy.getPort() != null ? proxy.getPort() : 8080;
            String noProxy = proxy.getNoProxy();
            String username = proxy.getUsername();
            String password = proxy.getPassword();
            client = client.proxy(spec -> {
                ProxyProvider.Builder builder = spec.type(ProxyProvider.Proxy.HTTP)
                        .host(proxy.getHost())
                        .port(proxyPort);
                if (username != null && !username.isBlank()) {
                    builder.username(username)
                           .password(u -> password != null ? password : "");
                }
                if (noProxy != null && !noProxy.isBlank()) {
                    builder.nonProxyHosts(noProxy);
                }
            });
            log.debug("Proxy configured: {}:{}", proxy.getHost(), proxyPort);
        }
        return client;
    }

    public SslContext build(boolean sslVerificationDisabled) {
        try {
            if (sslVerificationDisabled) {
                return SslContextBuilder.forClient()
                        .trustManager(InsecureTrustManagerFactory.INSTANCE)
                        .build();
            }

            List<X509Certificate> customCerts = loadStoredCerts();
            if (customCerts.isEmpty()) {
                return SslContextBuilder.forClient().build();
            }

            X509TrustManager combined = combinedTrustManager(customCerts);
            return SslContextBuilder.forClient().trustManager(combined).build();
        } catch (SSLException e) {
            throw new RuntimeException("SSL context build error", e);
        }
    }

    /** Parse PEM text (with or without headers) into an X509Certificate. */
    public static X509Certificate parsePem(String pem) throws Exception {
        String stripped = pem
                .replaceAll("-----BEGIN CERTIFICATE-----", "")
                .replaceAll("-----END CERTIFICATE-----", "")
                .replaceAll("\\s+", "");
        byte[] der = Base64.getDecoder().decode(stripped);
        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        return (X509Certificate) cf.generateCertificate(new ByteArrayInputStream(der));
    }

    // ── private helpers ───────────────────────────────────────────────────────

    private List<X509Certificate> loadStoredCerts() {
        List<X509Certificate> result = new ArrayList<>();
        for (TrustedCertificate tc : certRepo.findAll()) {
            try {
                result.add(parsePem(tc.getPemContent()));
            } catch (Exception e) {
                log.warn("Could not parse stored certificate '{}': {}", tc.getAlias(), e.getMessage());
            }
        }
        return result;
    }

    /**
     * Builds an X509TrustManager that tries the JVM default store first,
     * then falls back to the user-provided custom certificates.
     */
    private X509TrustManager combinedTrustManager(List<X509Certificate> customCerts) throws SSLException {
        try {
            // JVM default trust manager
            TrustManagerFactory defaultTmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
            defaultTmf.init((KeyStore) null);
            X509TrustManager defaultTm = pickX509(defaultTmf);

            // Custom certs trust manager
            KeyStore ks = KeyStore.getInstance(KeyStore.getDefaultType());
            ks.load(null, null);
            for (int i = 0; i < customCerts.size(); i++) {
                ks.setCertificateEntry("sam-cert-" + i, customCerts.get(i));
            }
            TrustManagerFactory customTmf = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
            customTmf.init(ks);
            X509TrustManager customTm = pickX509(customTmf);

            return new X509TrustManager() {
                @Override
                public void checkClientTrusted(X509Certificate[] chain, String authType) {}

                @Override
                public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                    try {
                        defaultTm.checkServerTrusted(chain, authType);
                    } catch (CertificateException ex) {
                        // JVM default didn't trust it — try user-added certs
                        customTm.checkServerTrusted(chain, authType);
                    }
                }

                @Override
                public X509Certificate[] getAcceptedIssuers() {
                    X509Certificate[] d = defaultTm.getAcceptedIssuers();
                    X509Certificate[] c = customTm.getAcceptedIssuers();
                    X509Certificate[] all = Arrays.copyOf(d, d.length + c.length);
                    System.arraycopy(c, 0, all, d.length, c.length);
                    return all;
                }
            };
        } catch (SSLException e) {
            throw e;
        } catch (Exception e) {
            throw new SSLException("Could not build combined trust manager: " + e.getMessage(), e);
        }
    }

    private static X509TrustManager pickX509(TrustManagerFactory tmf) {
        return Arrays.stream(tmf.getTrustManagers())
                .filter(m -> m instanceof X509TrustManager)
                .map(m -> (X509TrustManager) m)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("No X509TrustManager found"));
    }
}
