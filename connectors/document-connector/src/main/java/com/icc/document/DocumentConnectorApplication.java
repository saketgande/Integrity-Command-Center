package com.icc.document;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class DocumentConnectorApplication {

    public static void main(String[] args) {
        SpringApplication.run(DocumentConnectorApplication.class, args);
    }
}
