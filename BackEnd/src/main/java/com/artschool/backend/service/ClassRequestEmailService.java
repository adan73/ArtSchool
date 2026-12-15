package com.artschool.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class ClassRequestEmailService {

    private final JavaMailSender mailSender;

    @Value("${artschool.mail.from}")
    private String fromEmail;
 @Value("${artschool.mail.host}")
private String hostEmail;
    public ClassRequestEmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }
    
public void sendNewRegistrationEmail(
    String studentName,
    Integer age,
    Integer grade,
    String phone,
    String studentEmail,
    String className,
    String notes
) {
    SimpleMailMessage message = new SimpleMailMessage();

    message.setFrom(fromEmail);
    message.setTo(hostEmail);
    message.setReplyTo(studentEmail);

    message.setSubject(
        "ArtSchool - New Registration: " + className
    );

    message.setText(
        "Hello,\n\n" +
        "A student has submitted a new registration request.\n\n" +
        "Class: " + className + "\n" +
        "Student: " + studentName + "\n" +
        (age == null ? "" : "Student age: " + age + "\n") +
        (grade == null ? "" : "School grade: " + grade + "\n") +
        "Phone: " + phone + "\n" +
        "Email: " + studentEmail + "\n\n" +
        "Notes:\n" +
        (notes == null || notes.isBlank() ? "None" : notes) +
        "\n\n" +
        "Log in to ArtSchool to accept or decline this request.\n\n" +
        "ArtSchool Notifications"
    );

    mailSender.send(message);
}

    public void sendDecisionEmail(
        String studentEmail,
        String studentName,
        String className,
        String status,
        String declineReason
    ) {
        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(fromEmail);
        message.setTo(studentEmail);

        if ("ACCEPTED".equals(status)) {

            message.setSubject(
                "ArtSchool - Registration Accepted!"
            );

            message.setText(
                "Hello " + studentName + ",\n\n" +
                "Great news!\n\n" +
                "Your registration for the class \"" +
                className + "\" has been accepted.\n\n" +
                "We look forward to seeing you!\n\n" +
                "Best regards,\n" +
                "The ArtSchool Team"
            );

        } else if ("DECLINED".equals(status)) {

            message.setSubject(
                "ArtSchool - Registration Update"
            );

            message.setText(
                "Hello " + studentName + ",\n\n" +
                "Thank you for your interest in ArtSchool.\n\n" +
                "Unfortunately, we are unable to accept " +
                "your registration for \"" +
                className + "\" at this time.\n\n" +
                "Reason:\n" +
                declineReason + "\n\n" +
                "We hope to see you in another class soon.\n\n" +
                "Best regards,\n" +
                "The ArtSchool Team"
            );

        } else {
            return;
        }

        mailSender.send(message);
    }
}