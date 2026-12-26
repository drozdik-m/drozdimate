namespace Drozdimate.Business.Seeds.TestProject;

/// <summary>
/// What the "Test project" contains: a customer portal of a fictional water utility.
/// </summary>
/// <remarks>
/// The content covers every situation the project pages handle, such as trees with all levels, names at the limit and text that looks like markup.
/// The tests of the seed say which; check them after editing a text.
/// </remarks>
internal static class TestProjectContent
{
    /// <summary>
    /// The project's name; every run uses the same one.
    /// </summary>
    public const string Name = "Test project";

    /// <summary>
    /// The project's description, with every kind of formatting its preview supports.
    /// </summary>
    public const string Description = """
        # Customer portal for a regional water utility

        The utility supplies drinking water to about **84,000 households** and 3,200 companies. Customers now send meter readings by phone, e-mail or paper card, and call centre staff retype them. The portal lets customers handle the common requests themselves.

        ## Goals

        - Cut calls about readings and invoices by *at least 40 %* within a year.
        - Bill from readings that are no older than 5 days.
        - Give customers one place for invoices, contracts and outage notices.

        ## Scope

        1. Sign-in for households and companies
        2. Meter readings, including a photo of the meter
        3. Invoices and online payment
        4. Contract changes and moving house
        5. Planned and unplanned outages on a map

        > The billing system stays the source of truth. The portal never calculates an invoice.

        ## Systems involved

        | System | Owner | Connection |
        |--------|-------|------------|
        | Billing | Finance | REST API, nightly export |
        | Customer register | Customer care | Database views, read only |
        | Map server | Network operations | WMS layers |
        | Payment gateway | External provider | Redirect and callback |

        ## Constraints

        - Accessibility according to [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/).
        - Personal data stays within the EU.
        - Launch before the yearly meter reading campaign in October.

        Meter numbers use the format `WM-000000-00`. A reading sent to billing looks like this:

            { "meter": "WM-104482-07", "value": 1284.6, "readOn": "2026-10-04" }
        """;

    private const string GdprAssessment = """
        Check what personal data the portal processes and on what legal basis.

        Questions to answer:
        - How long are meter photos kept?
        - Who can see the consumption of a household?
        - What happens to an account after the contract ends?

        Output: a record of processing activities, approved by the utility's data protection officer.
        """;

    private const string BulkImport = """
        Property managers look after tens to hundreds of meters and will not type readings one by one. They upload a spreadsheet instead.

        Expected columns:
        1. Meter number (WM-000000-00)
        2. Date of the reading
        3. Value in cubic metres, up to 3 decimal places
        4. Note (optional)

        Steps:
        1. The manager uploads the file.
        2. The portal checks every row and shows the result before anything is stored.
        3. The manager fixes the rows in the portal or uploads a corrected file.
        4. The manager confirms and the valid rows are stored.

        Rules:
        - A file has at most 1,000 rows.
        - A meter that the manager does not look after is reported as unknown. The message must not reveal whether the meter exists.
        - Two rows for the same meter and day are an error, even if the values are equal.
        - A reading far above the usual consumption is a warning. The manager can confirm it.
        - Dates are accepted as 4.10.2026 and 2026-10-04.
        - Both a decimal comma and a decimal point are accepted.

        Open questions:
        - Do managers want to download the result of the check as a file?
        - Should the portal remember the order of columns from the last upload?
        - Two managers asked for photos in bulk. Customer care thinks the photo can stay optional for them, because their readings have been reliable so far.

        Not included: a direct connection to the managers' own software. Three of them asked for it, and it is planned for the second phase.
        """;

    private const string AccountMigration = """
        The old form stored each reading as free text, so values need parsing.

        Known problems:
        - about 1,900 people registered more than once
        - readings before 2023 have no time, only a date
        - closed contracts are marked by the word "ENDED" in the name
        """;

    /// <summary>
    /// Gets the project's areas with their work items, in their order.
    /// </summary>
    public static IReadOnlyList<SeedArea> Areas =>
    [
        Analysis,
        Design,
        Architecture,
        Backend,
        Frontend,
        Integrations,
        DataMigration,
        Testing,
        Infrastructure,
        ProjectManagement,
        Handover,
        Others,
    ];

    private static SeedArea Analysis => new(
        "Analysis",
        "Gathering and refining requirements, mapping the current processes of customer care, and agreeing the scope with the utility.",
        10)
    {
        Items =
        [
            new("Interviews with stakeholders")
            {
                Children =
                [
                    new("Customer care", "Two sessions: one with call centre staff, one with the branch office.", Estimate: new(8, 24, 12)),
                    new("Finance", Estimate: new(4, 16, 8)),
                    new("Network operations", Estimate: new(4, 16, 8)),
                ],
            },
            new("Map the current meter reading process", "Include the paper card and the phone line. Ask for the numbers of the last campaign.", Estimate: new(16, 48, 24)),
            new("Requirements document", "Reviewed by the utility in two rounds.")
            {
                Children =
                [
                    new("Functional requirements", Estimate: new(40, 120, 64)),
                    new("Non-functional requirements", "Response times, availability, accessibility and data retention.", Estimate: new(16, 48, 24)),
                    new("Glossary", Estimate: new(4, 16, 8)),
                ],
            },
            new("GDPR assessment", GdprAssessment, Estimate: new(16, 80, 32)),
            new("Scope sign-off", Estimate: new(4, 24, 8)),
        ],
    };

    private static SeedArea Design => new(
        "UX and UI design",
        "User research, wireframes, visual design and usability tests with real customers.",
        8)
    {
        Items =
        [
            new("User research")
            {
                Children =
                [
                    new("Interviews with 8 households", Estimate: new(32, 80, 48)),
                    new("Interviews with 3 property managers", "They look after up to 400 meters each, so they need bulk entry.", Estimate: new(12, 40, 16)),
                ],
            },
            new("Wireframes")
            {
                Children =
                [
                    new("Sign-in and registration", Estimate: new(8, 24, 16)),
                    new("Meter reading")
                    {
                        Children =
                        [
                            new("Phone", Estimate: new(8, 32, 16)),
                            new("Desktop"),
                        ],
                    },
                    new("Invoices", Estimate: new(8, 24, 12)),
                ],
            },
            new("Visual design")
            {
                Children =
                [
                    new("Design system", Estimate: new(40, 120, 64)),
                ],
            },
            new("Usability test", Estimate: new(24, 64, 32)),
            new("Usability test", "Second round, after the changes from the first one are in the prototype."),
        ],
    };

    private static SeedArea Architecture => new(
        "Architecture",
        "Solution architecture, security concept and technical decisions.",
        5)
    {
        Items =
        [
            new("Context and container diagrams", Estimate: new(8, 32, 16)),
            new("Security concept", "Threat model, roles, session handling and audit log.", Estimate: new(16, 64, 32)),
            new("Decision: how to store meter photos", Estimate: new(4, 24, 8)),
            new("SSO", Estimate: new(16, 80, 24)),
            new("Proof of concept: billing API", Estimate: new(0, 0, 0)),
        ],
    };

    private static SeedArea Backend => new(
        "Backend development",
        "Business logic, data storage and the API used by the portal.",
        25)
    {
        Items =
        [
            new("Accounts and sign-in")
            {
                Children =
                [
                    new("Registration with customer number", "The customer number and the number of any past invoice must match.", Estimate: new(24, 80, 40)),
                    new("Sign-in", Estimate: new(16, 64, 24)),
                    new("Password reset", Estimate: new(8, 32, 16)),
                    new("Shared access for household members")
                    {
                        Children =
                        [
                            new("Invite by e-mail", Estimate: new(16, 48, 24)),
                            new("Revoke access", Estimate: new(4, 16, 8)),
                        ],
                    },
                ],
            },
            new("Meter readings", "The core of the portal. Everything here must work before the October campaign.")
            {
                Children =
                [
                    new("Accept a reading")
                    {
                        Children =
                        [
                            new("Validate a reading")
                            {
                                Children =
                                [
                                    new("Compare with previous readings")
                                    {
                                        Children =
                                        [
                                            new("Detect unusual consumption")
                                            {
                                                Children =
                                                [
                                                    new("Seasonal limits")
                                                    {
                                                        Children =
                                                        [
                                                            new("Limits for gardens and swimming pools")
                                                            {
                                                                Children =
                                                                [
                                                                    new("Load limits from the yearly table", Estimate: new(4, 24, 8)),
                                                                    new("Let customer care override the limit for a single meter and record who changed it and why", "The override ends with the next accepted reading."),
                                                                ],
                                                            },
                                                        ],
                                                    },
                                                    new("Suspected leak", Estimate: new(8, 120, 24)),
                                                ],
                                            },
                                        ],
                                    },
                                    new("Reject readings lower than the last one", "Except after a meter replacement.", Estimate: new(8, 32, 12)),
                                ],
                            },
                            new("Store the meter photo", Estimate: new(16, 64, 24)),
                        ],
                    },
                    new("Reading history", Estimate: new(16, 48, 24)),
                    new("Bulk import for property managers", BulkImport),
                ],
            },
            new("Invoices", Estimate: new(32, 112, 48))
            {
                Children =
                [
                    new("Invoice list", Estimate: new(16, 48, 24)),
                    new("Download as PDF", Estimate: new(8, 40, 16)),
                ],
            },
            new("Contracts")
            {
                Children =
                [
                    new("Change of contact details", Estimate: new(8, 32, 16)),
                    new("Moving house", "Closes the contract at the old address and opens one at the new address.", Estimate: new(32, 128, 56)),
                    new("Change of payment method", Estimate: new(16, 64, 24)),
                ],
            },
            new("Notifications")
            {
                Children =
                [
                    new("E-mail templates")
                    {
                        Children =
                        [
                            new("Reminder to send a reading", Estimate: new(4, 16, 8)),
                            new("New invoice", Estimate: new(4, 16, 8)),
                            new("Planned outage", Estimate: new(4, 16, 8)),
                        ],
                    },
                    new("Text messages", Estimate: new(16, 72, 32)),
                ],
            },
            new("Audit log", Estimate: new(16, 56, 24)),
        ],
    };

    private static SeedArea Frontend => new(
        "Frontend development",
        "The web portal for customers and the back office for customer care.",
        20)
    {
        Items =
        [
            new("Application shell")
            {
                Children =
                [
                    new("Navigation", Estimate: new(8, 32, 16)),
                    new("Error pages", Estimate: new(4, 16, 8)),
                ],
            },
            new("Pages", "One item per page. Loading, empty and error states are part of each.")
            {
                Children =
                [
                    new("Overview", Estimate: new(16, 48, 24)),
                    new("Sign-in", Estimate: new(8, 24, 12)),
                    new("Registration", Estimate: new(16, 48, 24)),
                    new("Password reset", Estimate: new(4, 16, 8)),
                    new("Send a reading", Estimate: new(32, 112, 48)),
                    new("Reading history", "Chart and table. The table is the accessible alternative.", Estimate: new(24, 72, 40)),
                    new("Invoices", Estimate: new(12, 40, 20)),
                    new("Invoice detail", Estimate: new(8, 32, 16)),
                    new("Payment result", Estimate: new(4, 16, 8)),
                    new("Contracts", Estimate: new(8, 32, 16)),
                    new("Moving house", Estimate: new(24, 96, 40)),
                    new("Outage map"),
                    new("Outage detail"),
                    new("Notification settings", Estimate: new(8, 32, 16)),
                    new("Household members", Estimate: new(16, 48, 24)),
                    new("Help and contact", Estimate: new(4, 12, 8)),
                ],
            },
            new("Back office for customer care")
            {
                Children =
                [
                    new("Customer search", Estimate: new(16, 56, 24)),
                    new("Queue of rejected readings")
                    {
                        Children =
                        [
                            new("Filter & sort", Estimate: new(8, 32, 16)),
                            new("Approve or return with a comment", Estimate: new(12, 40, 20)),
                        ],
                    },
                    new("Outage editor"),
                ],
            },
            new("Show customer texts safely, e.g. \"<b>Novák & Sons</b>\"", "A name such as <script>alert('hi')</script> must appear as text.", Estimate: new(4, 16, 8)),
            new("Czech, English and Ukrainian (Українська) texts", "Příliš žluťoučký kůň úpěl ďábelské ódy. Use this sentence to check fonts. 💧", Estimate: new(24, 96, 40)),
        ],
    };

    private static SeedArea Integrations => new(
        "Integrations",
        """
        Connections to other systems:
        - billing
        - customer register
        - map server
        - payment gateway
        """,
        8)
    {
        Items =
        [
            new("Billing system")
            {
                Children =
                [
                    new("Send accepted readings", Estimate: new(24, 96, 40)),
                    new("Receive invoices", "Nightly export at 02:00. Late files must not block the portal.", Estimate: new(32, 144, 56)),
                    new("Retry failed transfers", Estimate: new(8, 48, 16)),
                ],
            },
            new("Customer register")
            {
                Children =
                [
                    new("Read customers and meters", Estimate: new(24, 96, 40)),
                ],
            },
            new("Map server"),
            new("Payment gateway", "Test environment: https://payments.example.com/sandbox")
            {
                Children =
                [
                    new("Start a payment", Estimate: new(8, 40, 16)),
                    new("Process the callback", Estimate: new(16, 72, 24)),
                    new("Daily reconciliation"),
                ],
            },
        ],
    };

    private static SeedArea DataMigration => new(
        "Data migration",
        "Moving accounts and reading history from the old web form.",
        4)
    {
        Items =
        [
            new("Migrate accounts and seven years of meter reading history from the old web form, including duplicate registrations, closed contracts and readings that were corrected by hand in customer care last year", AccountMigration),
            new("Clean up duplicate accounts"),
            new("Trial migration"),
            new("Production migration"),
        ],
    };

    private static SeedArea Testing => new(
        "Testing",
        "Functional, performance, security and accessibility testing.",
        8)
    {
        Items =
        [
            new("Test plan", Estimate: new(8, 32, 16)),
            new("Test data", Estimate: new(16, 64, 24)),
            new("Automated end-to-end tests", "Sign-in, sending a reading and paying an invoice.", Estimate: new(40, 144, 72)),
            new("Performance test", "2,000 people sending a reading within 10 minutes, as on the last day of the campaign.", Estimate: new(24, 80, 40)),
            new("Penetration test", Estimate: new(32, 96, 48)),
            new("Accessibility audit", Estimate: new(16, 48, 24)),
            new("Acceptance testing with the utility", Estimate: new(40, 160, 80)),
            new("Bug fixing", Estimate: new(80, 360, 160)),
        ],
    };

    private static SeedArea Infrastructure => new(
        "DevOps and infrastructure",
        "Environments, build and release pipeline, monitoring and backups.",
        4)
    {
        Items =
        [
            new("Environments")
            {
                Children =
                [
                    new("Test", Estimate: new(8, 32, 16)),
                    new("Staging", Estimate: new(8, 32, 12)),
                    new("Production", Estimate: new(16, 64, 24)),
                ],
            },
            new("Build and release pipeline", Estimate: new(16, 64, 24)),
            new("Monitoring and alerts", Estimate: new(12, 48, 24)),
            new("Backups")
            {
                Children =
                [
                    new("Restore drill", "A backup counts only after it was restored once.", Estimate: new(4, 24, 8)),
                ],
            },
        ],
    };

    private static SeedArea ProjectManagement => new(
        "Project management",
        "Planning, coordination, reporting and risk management.",
        5)
    {
        Items =
        [
            new("Kick-off", Estimate: new(2.25m, 8, 4)),
            new("Weekly status meetings", Estimate: new(96, 96, 96)),
            new("Risk register", Estimate: new(8, 32, 16)),
            new("Bug fixing", "Reserve for coordination of fixes after launch.", Estimate: new(16, 80, 32)),
        ],
    };

    private static SeedArea Handover => new(
        "Documentation, training and handover to customer care",
        "User guides, administrator manual and training of the call centre.",
        3)
    {
        Items =
        [
            new("Training for call centre staff", "Two groups, half a day each."),
        ],
    };

    private static SeedArea Others => new(
        "Others",
        string.Empty,
        0);
}
