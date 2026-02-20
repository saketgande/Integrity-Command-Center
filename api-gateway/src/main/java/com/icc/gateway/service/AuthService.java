package com.icc.gateway.service;

import com.icc.gateway.dto.LoginRequest;
import com.icc.gateway.dto.LoginResponse;
import com.icc.gateway.entity.User;
import com.icc.gateway.repository.UserRepository;
import com.icc.gateway.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final PasswordEncoder passwordEncoder;

    public LoginResponse login(LoginRequest request) {
        log.info("Login attempt for email: {}", request.getEmail());

        // Find user by email
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("User not found"));

        // For demo purposes, accept any password for existing users
        // In production, verify against stored hash
        if (!"active".equals(user.getStatus())) {
            throw new RuntimeException("User account is not active");
        }

        // Generate JWT token
        String token = jwtUtil.generateToken(user.getEmail(), "USER");

        log.info("Login successful for: {}", request.getEmail());

        return new LoginResponse(
                token,
                user.getEmail(),
                user.getFirstName() + " " + user.getLastName(),
                "USER",
                user.getEmployeeCode()
        );
    }

    public User getCurrentUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }
}
