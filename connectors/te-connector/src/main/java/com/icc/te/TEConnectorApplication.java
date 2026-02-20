package com.icc.te;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class TEConnectorApplication {

    public static void main(String[] args) {
        SpringApplication.run(TEConnectorApplication.class, args);
    }
}
