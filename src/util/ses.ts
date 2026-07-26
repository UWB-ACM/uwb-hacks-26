import "server-only";
import { render } from "react-email";
import { SESClient, SendEmailCommand, Body } from "@aws-sdk/client-ses";
import { Project } from "./dataTypes";
import { ProjectWithJudgeFeedback } from "./db/project";
import { DevpostEmail, DEVPOST_EMAIL_SUBJECT, getDevpostEmailText } from "./emails/templates/devpost";
import { ProjectFeedbackEmail, PROJECT_FEEDBACK_EMAIL_SUBJECT, getProjectFeedbackEmailText } from "./emails/templates/project-feedback";
import { TableAssignmentsEmail, TABLE_ASSIGNMENTS_EMAIL_SUBJECT, getTableAssignmentsEmailText } from "./emails/templates/table-assignments";

const FROM_EMAIL = "noreply@uwbhacks.com"; // TODO: change to env variable
const EMAIL_SRC = `UWB Hacks <${FROM_EMAIL}>`;

// TODO: add logging for when emails are sent (shown in dashboard to cross-check when and if emails were sent successfully in or out testing mode)

const TEST_MODE = false;
const TEST_EMAIL = ""; // TODO: add test email
const SEND_DELAY_MS = 100;

const ses = new SESClient({
    region: process.env.AWS_REGION as string,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID as string,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY as string,
    },
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// AWS SES email bodies use HTML and a Text fallback for older email clients
// Charset specifies character encoding. Can be changed to support special characters
export type EmailBody = {
    Text: { Data: string; Charset?: string };
    Html?: { Data: string; Charset?: string };
};

// to send an email, there must be a recipient/destination email address (to), email subject,
// and email body sender/source email is not included because we will be sending all emails
// using the same source email: EMAIL_SRC
type SendEmailParams = {
    to: string;
    subject: string;
    body: EmailBody;
};

// Sends an email to 1 recipient using AWS SES
// does not send emails to multiple recipients, to make make error-catching easier
async function sendEmail({
    to,
    subject,
    body,
}: SendEmailParams): Promise<void> {
    const destinationEmail = TEST_MODE ? TEST_EMAIL : to; // send to test email in test mode

    const command = new SendEmailCommand({
        Source: EMAIL_SRC,
        Destination: {
            ToAddresses: [destinationEmail], // SendEmailCommand takes an array of recipient addresses
        },
        Message: {
            Subject: {
                Data: subject,
            },
            Body: body,
        },
    });

    await ses.send(command);
}

// loops through list of email recipients to send each an identical email
export async function sendEmailBatch(
emails: string[], // recipient email addresses
subject: string, // email subject
message: EmailBody, // email body that will be sent to each email address
): Promise<{
    successfulEmails: string[];
    failedEmails: { email: string; error: unknown }[];
}> {
    const successfulEmails: string[] = [];
    const failedEmails: { email: string; error: unknown }[] = [];

    const targets = TEST_MODE ? emails.slice(0, 1) : emails;

    // it's important to send an email to each recipient individually to catch errors in individual send attempts
    for (const email of targets) {
        try {
            await sendEmail({
                to: email,
                subject,
                body: message,
            });

            if (TEST_MODE) {
                failedEmails.push({
                    email,
                    error: "TEST MODE: sent to test inbox instead",
                });
            } else {
                successfulEmails.push(email);
            }
        } catch (error) {
            console.error("SES send failed:", email, error);
            failedEmails.push({ email, error });
        }
        await delay(SEND_DELAY_MS);
    }
    return { successfulEmails, failedEmails };
}

/**
 * Sends multiple emails with same subject/body
 * Handles the logic for retrying failed emails
 * @param emails: string[],  recipient email addresses
 * @param subject: string, email subject
 * @param message: EmailBody, email body that will be sent to each email address
 */
export async function sendEmails(
    emails: string[], // recipient email addresses
    subject: string, // email subject
    message: EmailBody, // email body that will be sent to each email address
): Promise<{
    successfulEmails: string[];
    failedEmails: { email: string; error: unknown }[];
}> {
    let { successfulEmails, failedEmails } = await sendEmailBatch(
        emails,
        subject,
        message,
    ); // attempt sending

    while (failedEmails.length > 0) {
        // if some emails failed, resend them
        const pending = failedEmails.map((f) => f.email);
        const retry = await sendEmailBatch(pending, subject, message); // resend failed emails
        successfulEmails.push(...retry.successfulEmails);
        failedEmails = retry.failedEmails;

        if (retry.failedEmails.length === pending.length) {
            // no retried emails succeeded
            break; // TODO: add logic to handle failed emails (likely requires setting up AWS SES bounce/complaint forwarding)
        }
    } 

    return { successfulEmails, failedEmails };
}

/**
 * Sends Devpost linking emails
 * @param targets: { devpost_email: string; code: string }[], list of devpost email addresses
 *  and codes to send for email-devpost linking
 * @returns list of successful and failed emails, to allow for error handling/resending failed emails
 */
export async function sendDevpostLinkingEmails(
    targets: { devpost_email: string; code: string }[],
) {
    const successfulEmails: string[] = [];
    const failedEmails: { email: string; error: unknown }[] = [];

    const baseUrl = "https://uwbhacks.com";
    const recipients = TEST_MODE
        ? [{ devpost_email: TEST_EMAIL, code: "123456" }]
        : targets;

    for (const target of recipients) {
        const link = `${baseUrl}/link-devpost?code=${target.code}`;

        if(!target.devpost_email || !target.code) {
            console.error("Missing devpost email or code:", target.devpost_email, target.code);
            continue;
        }
        
        try {
            await sendEmail({
                to: target.devpost_email,
                subject: DEVPOST_EMAIL_SUBJECT,
                body: { // uses an inline template abstracted into a JSON file. Optimally, this should be done by creating a SES template in the AWS console
                    Text: { Data: getDevpostEmailText({ link, devpostEmail: target.devpost_email }) },
                    Html: { Data: await render(DevpostEmail({ link, devpostEmail: target.devpost_email })) },
                } satisfies EmailBody,
            });

            if (TEST_MODE) {
                failedEmails.push({
                    email: target.devpost_email,
                    error: "TEST MODE: Messages sent to test inbox",
                });
            } else {
                successfulEmails.push(target.devpost_email);
            }
        } catch (error) {
            console.error("SES send failed:", target.devpost_email, error);

            failedEmails.push({
                email: target.devpost_email,
                error,
            });
        }

        await delay(SEND_DELAY_MS);
    }

    return { successfulEmails, failedEmails };
}

/**
 * Sends table assignment emails to hackathon participants
 * @param projects: Project[], list of projects to send table assignment emails to
 * @returns list of successful and failed emails, to allow for error handling/resending failed emails
 */
export async function sendTableAssignmentEmails(projects: Project[]) {
    const successfulEmails: string[] = [];
    const failedEmails: { email: string; error: unknown }[] = [];

    // only send 1 project's info in testing mode to avoid spamming test inbox
    const recipientProjects = TEST_MODE ? projects.slice(0, 1) : projects;

    for (const p of recipientProjects) {
        const destinationEmails = TEST_MODE ? [TEST_EMAIL] : p.userEmails;

        if(!p.room || !p.tableNum) { // don't send an email if the project has no room or table number
            console.error("Missing room or table number:", p.room, p.tableNum);
            continue;
        }

        for (const email of destinationEmails) {
            const command = new SendEmailCommand({
                Source: EMAIL_SRC,
                Destination: {
                    ToAddresses: [email],
                },
                Message: {
                    Subject: {
                        Data: TABLE_ASSIGNMENTS_EMAIL_SUBJECT,
                    },
                    Body: {
                        Text: {
                            Data: getTableAssignmentsEmailText({ room: p.room, tableNum: p.tableNum.toString() }),
                        },
                        Html: {
                            Data: await render(TableAssignmentsEmail({ room: p.room, tableNum: p.tableNum.toString() })),
                        },
                    },
                },
            });

            try {
                await ses.send(command);

                if (TEST_MODE) {
                    failedEmails.push({
                        email,
                        error: "TEST_MODE: sent to test email instead",
                    });
                } else {
                    successfulEmails.push(email);
                }
            } catch (error) {
                console.error("SES send failed:", email, error);
                failedEmails.push({ email, error });
            }

            await delay(100);
        }
    }

    return { successfulEmails, failedEmails };
}

/**
 * Returns a new array with the items shuffled.
 * @param items - is the array to shuffle (not modified).
 */
function shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * Sends hackathon participants the feedback their judges left after the
 * hackathon concludes. Judge assignments where the judge neither scored any
 * questions nor wrote feedback are dropped entirely. Remaining feedback is
 * anonymized and shuffled so participants cannot map comments back to
 * individual judges.
 * A separate roster of the participating judges is shown at the bottom so
 * participants can reach out to network.
 *
 * @param projectsWithFeedback - is the list of projects paired with their judge assignments.
 */
export async function sendProjectFeedbackEmails(
    projectsWithFeedback: ProjectWithJudgeFeedback[],
) {
    const allSuccessfulEmails: string[] = [];
    const allFailedEmails: { email: string; error: unknown }[] = [];

    const subject = PROJECT_FEEDBACK_EMAIL_SUBJECT;

    const recipientProjects = TEST_MODE
        ? projectsWithFeedback.slice(0, 3)
        : projectsWithFeedback;

    for (const p of recipientProjects) {
        const destinationEmails = TEST_MODE ? [TEST_EMAIL] : p.userEmails;

        try {
            const judgesWithScores = new Set(
                p.judgeScores.map((s) => s.judgeId),
            );

            // Only count judges who actually engaged with the project.
            const participatingJudges = p.judgeAssignments.filter(
                (ja) => judgesWithScores.has(ja.judgeId) || ja.feedback,
            );

            const feedbackItems = shuffle(
                participatingJudges
                    .map((ja) => ja.feedback)
                    .filter((f): f is string => !!f),
            );

            const judgeNames = Array.from(
                new Set(
                    participatingJudges
                        .map((ja) => ja.judgeName?.trim())
                        .filter((n): n is string => !!n),
                ),
            ).sort((a, b) => a.localeCompare(b));

            // Aggregate per-question averages across all judges who scored.
            const scoresByQuestion = new Map<
                number,
                { questionText: string; total: number; count: number }
            >();
            for (const s of p.judgeScores) {
                const entry = scoresByQuestion.get(s.questionId);
                if (entry) {
                    entry.total += s.score;
                    entry.count += 1;
                } else {
                    scoresByQuestion.set(s.questionId, {
                        questionText: s.questionText,
                        total: s.score,
                        count: 1,
                    });
                }
            }
            const questionScores = Array.from(scoresByQuestion.values()).map(
                (q) => ({
                    questionText: q.questionText,
                    averageScore: q.total / q.count,
                }),
            );

            // Nothing to send - skip this project entirely.
            if (questionScores.length === 0 && feedbackItems.length === 0) {
                continue;
            }

            const textScores = questionScores.length
                ? `Scores (averaged across your judges):\n${questionScores
                      .map(
                          (s) =>
                              `- ${s.questionText}: ${s.averageScore.toFixed(2)}`,
                      )
                      .join("\n")}\n\n`
                : "";

            const textFeedback = feedbackItems.length
                ? `Feedback:\n${feedbackItems.map((f, i) => `${i + 1}. ${f}`).join("\n\n")}`
                : "";
            const textJudges = judgeNames.length
                ? `\n\nYour project was reviewed by:\n${judgeNames.map((n) => `- ${n}`).join("\n")}`
                : "";

            const scoresHtml = questionScores.length
                ? `
              <h3 style="margin:24px 0 8px; font-size:16px; color:#111;">
                Scores
              </h3>
              <p style="margin:0 0 8px; font-size:13px; color:#777;">
                Averaged across your judges.
              </p>
              <table cellpadding="0" cellspacing="0" style="width:100%; border-collapse:collapse;">
                ${questionScores
                    .map(
                        (s) => `
                <tr>
                  <td style="padding:6px 8px 6px 0; font-size:15px; color:#444; line-height:1.5;">${s.questionText}</td>
                  <td style="padding:6px 0; font-size:15px; color:#1d4ed8; line-height:1.5; text-align:right; white-space:nowrap;"><strong>${s.averageScore.toFixed(2)}</strong></td>
                </tr>`,
                    )
                    .join("")}
              </table>`
                : "";

            const feedbackHtml = feedbackItems.length
                ? `
              <h3 style="margin:24px 0 8px; font-size:16px; color:#111;">
                Feedback
              </h3>
              <!-- Main message box -->
              <div style="margin:8px 0 0; padding:16px; background:#f0f7ff; border-left:4px solid #0a84dc;">
                ${feedbackItems
                    .map(
                        (f) => `
                    <p style="margin:0 0 12px; font-size:16px; color:#1d4ed8; line-height:1.5;">
                        ${f}
                    </p>`,
                    )
                    .join("")}
              </div>`
                : "";

            const judgesHtml = judgeNames.length
                ? `
              <h3 style="margin:24px 0 8px; font-size:16px; color:#111;">
                Your project was reviewed by
              </h3>
              <p style="margin:0 0 4px; font-size:13px; color:#777;">
                Comments above are anonymized and shown in random order. Feel free to reach out to network or ask follow-up questions.
              </p>
              <ul style="margin:8px 0 0; padding-left:20px; font-size:15px; color:#444; line-height:1.7;">
                ${judgeNames.map((n) => `<li>${n}</li>`).join("")}
              </ul>`
                : "";
            
            const textBody = getProjectFeedbackEmailText({ scores: questionScores, feedbackItems, judgeNames })
            const htmlBody = ProjectFeedbackEmail({ scores: questionScores, feedbackItems, judgeNames })

            const emailBody: EmailBody = {
                Text: { Data: textBody },
                Html: { Data: await render(ProjectFeedbackEmail({ scores: questionScores, feedbackItems, judgeNames })) },
            };
            const { successfulEmails, failedEmails } = await sendEmails(
                destinationEmails,
                subject,
                emailBody,
            );

            allSuccessfulEmails.push(...successfulEmails);
            allFailedEmails.push(...failedEmails);
        } catch (e) {
            allFailedEmails.push(
                ...destinationEmails.map((email) => ({
                    email,
                    error: "Unknown (see logs)",
                })),
            );

            console.error(e);
        }
    }
    return { allSuccessfulEmails, allFailedEmails };
}