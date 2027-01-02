using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Risks;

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

    // Every kind of formatting the preview supports
    private const string BackOfficeModule = """
        Pages for the employees of the utility: search for a customer, check unusual readings and announce outages.
        The search also finds names typed without accents, such as "Dvorakova" for Dvořáková.
        """;

    private const string MapServerRisk = "Because the map server is ten years old, it may refuse requests from the internet, which means we have to put a server of our own in front of it.";

    private const string PhotoRetentionRisk = "Because nobody has said how long meter photos may be kept, we may have to delete old ones, which means another nightly job.";

    private const string SpreadsheetRisk = "Because property managers send their spreadsheets in many different forms, the import may refuse a large part although the readings are correct, which means that customer care must answer the same questions again and again, that we have to add a step in which a manager says what each column contains, that this step has to be designed, translated into three languages and tested with real sheets, and that the managers who tried it in the first week and gave up have to be asked to try it once more.";

    private const string ProjectBrief = """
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

    private const string RequirementsV2 = """
        # Requirements v2

        This version contains the comments of customer care, finance and network operations. Each requirement has a number that stays the same in later versions. A requirement that is dropped keeps its number and is marked as dropped.

        Priorities: **must** is needed before the October campaign, **should** is expected in the first half year, **could** is done when there is time.

        ## 1. Accounts and sign-in

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | A-01 | A household registers with its customer number and the number of any invoice of the last three years. | must |
        | A-02 | A company registers with its company number. Customer care confirms the first account of each company. | must |
        | A-03 | A person can manage several customer numbers with one account, for example a flat and a cottage. | must |
        | A-04 | The account holder can invite other people of the household by e-mail and remove them at any time. | should |
        | A-05 | A forgotten password is reset by a link that is valid for one hour and works once. | must |
        | A-06 | After five failed attempts, sign-in waits for 15 minutes. The person gets an e-mail about it. | must |
        | A-07 | Employees of the utility sign in with their company account and never with a password of the portal. | must |
        | A-08 | An account without a valid contract stays readable for 14 months, then it is deleted. | should |

        The message after a failed registration must not reveal whether the customer number exists. It says that the numbers do not match and offers the phone number of customer care.

        ## 2. Meter readings

        Readings are the reason for the project. In October about 60 % of all readings of the year arrive within three weeks.

        ### 2.1 Entering a reading

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | R-01 | A customer enters a reading in at most three steps on a phone: choose the meter, enter the value, confirm. | must |
        | R-02 | The page shows the last three readings with their dates before the customer enters a new one. | must |
        | R-03 | A reading has up to 3 decimal places. A decimal comma and a decimal point are both accepted. | must |
        | R-04 | A customer can add one photo of the meter. The photo is optional. | must |
        | R-05 | A reading can be dated up to 14 days back, never into the future. | must |
        | R-06 | A customer can correct a reading until billing has used it. The first value stays in the history. | should |
        | R-07 | A reading that was started on a phone and interrupted is still there when the customer returns within a day. | could |

        ### 2.2 Checking a reading

        The portal compares a reading with the usual consumption of the meter. The usual consumption comes from the readings of the last three years, adjusted to the season.

        - A reading lower than the last one is refused, except after a replacement of the meter.
        - A reading more than 50 % above the usual consumption needs a confirmation. The page asks *"Is the value correct?"* and shows the usual range.
        - A reading more than 300 % above the usual consumption is accepted, but customer care gets a task to call the customer. It may be a leak.
        - Meters for gardens and swimming pools have their own limits. They are in a table that customer care updates once a year.
        - Customer care can change the limit of a single meter. The portal records who changed it, when and why.

        ### 2.3 Property managers

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | R-20 | A property manager uploads a spreadsheet with up to 1,000 readings. | must |
        | R-21 | The portal checks every row and shows the result before anything is stored. | must |
        | R-22 | Wrong rows can be corrected in the portal without another upload. | should |
        | R-23 | The result of the check can be downloaded as a file. | could |
        | R-24 | A direct connection to the software of property managers. | dropped, second phase |

        ### 2.4 Reminders

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | R-30 | The portal reminds customers by e-mail when the campaign starts, and again one week before it ends. | must |
        | R-31 | Nobody who has already sent a reading gets a reminder for that meter. | must |
        | R-32 | A property manager gets one e-mail with all missing meters instead of one per meter. | should |
        | R-33 | A customer can turn reminders off. The page explains that the consumption is then estimated when no reading arrives. | should |
        | R-34 | Customer care sees how many reminders were sent, how many could not be delivered, and to whom. | should |

        Reminders are sent in batches between 8:00 and 18:00, so that the call centre is open when people have questions. The text of a reminder contains the number of the meter, the last reading and a link that leads directly to the page for the new one. The link does not sign the customer in.

        When a customer sends no reading by the end of the campaign, billing estimates the consumption from the previous year. The portal marks such an invoice as estimated and offers to send the real value, which finance then uses for a corrected invoice.

        ## 3. Invoices and payments

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | I-01 | A customer sees all invoices of the last five years with their amount, due date and state. | must |
        | I-02 | Every invoice can be downloaded as the same PDF that is sent by post. | must |
        | I-03 | An open invoice can be paid by card or bank transfer. The portal never stores card numbers. | must |
        | I-04 | A payment appears within one minute as "being processed" and within one working day as "paid". | must |
        | I-05 | A customer can switch from paper to electronic invoices, and back. | should |
        | I-06 | A customer can ask for payment in instalments. The request goes to finance, who answer by e-mail. | could |

        The portal shows amounts exactly as the billing system sends them. It does not add, round or convert anything.

        ## 4. Contracts

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | C-01 | A customer changes the phone number, e-mail address and postal address without help. | must |
        | C-02 | A customer reports a move with the date, the last reading at the old address and the new address. | should |
        | C-03 | When someone else takes over the old address, both sides confirm the same reading. | should |
        | C-04 | A change of the payment method takes effect with the next invoice. The page says which one that is. | should |
        | C-05 | A customer can end a contract. Customer care calls back before it takes effect. | could |

        A change of the contract holder, for example after an inheritance, always goes through customer care. The portal only explains which papers are needed.

        ## 5. Outages

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | O-01 | A map shows current and planned outages. It is visible without signing in. | must |
        | O-02 | The list next to the map contains the same outages as text, sorted by street. | must |
        | O-03 | A customer gets an e-mail at least 48 hours before a planned outage at their address. | must |
        | O-04 | A customer can choose text messages instead of e-mail. | should |
        | O-05 | A person can report a leak with a place on the map and a photo, also without an account. | should |

        Network operations enter outages in the map server. The portal reads them every five minutes and shows the time of the last update.

        ## 6. Work of customer care

        | Number | Requirement | Priority |
        |--------|-------------|----------|
        | S-01 | An employee finds a customer by name, address, customer number or meter number. | must |
        | S-02 | An employee sees the portal as the customer sees it, without being able to pay or change the password. | must |
        | S-03 | An employee can enter a reading for a customer who calls. The history says that it came by phone. | must |
        | S-04 | Tasks from unusual readings are in one list. Each has a state and an assigned employee. | must |
        | S-05 | Every access to the data of a customer is recorded and kept for two years. | must |

        ## 7. Quality

        - **Speed**: a page is usable within 2 seconds on a phone with an average mobile connection. This also holds in October with 4,000 people at the same time.
        - **Availability**: 99.5 % per month, measured from 6:00 to 22:00. Maintenance takes place at night and is announced two days ahead.
        - **Accessibility**: WCAG 2.2, level AA. An independent expert checks it before the launch.
        - **Languages**: Czech and English. Ukrainian for the pages about registration and outages.
        - **Browsers**: the two latest versions of the common browsers on phones and computers.
        - **Personal data**: stored within the EU. Meter photos are deleted 90 days after billing has used the reading.
        - **Traceability**: each reading can be followed from the entry to the invoice.

        ## 8. What changed since version 1

        1. The photo of the meter is optional (R-04). In version 1 it was mandatory.
        2. Property managers upload a spreadsheet (R-20 to R-23). Version 1 had no bulk entry.
        3. The limit for unusual readings is 50 % instead of 30 %. With 30 %, every fourth reading of a garden meter would have needed a confirmation.
        4. Leaks can be reported without an account (O-05).
        5. The direct connection for property managers moved to the second phase (R-24).

        ## 9. How the requirements are accepted

        Customer care tests every **must** requirement with real tasks in the test environment. Finance does the same for section 3, network operations for section 5. A requirement is accepted when the test succeeds twice in a row, once on a phone and once on a computer.

        Errors are sorted into three groups:

        - **Blocking**: a must requirement cannot be used at all. The launch waits.
        - **Serious**: there is a way around it that customer care can explain on the phone. It is repaired within ten working days after the launch.
        - **Minor**: everything else. It goes into the list for the first half year.

        The utility and the supplier decide together which group an error belongs to. When they disagree, the head of customer care has the last word.
        """;

    private const string RequirementsV1 = """
        # Requirements v1

        1. Customers register with their customer number.
        2. Customers enter meter readings. **A photo of the meter is mandatory.**
        3. A reading more than 30 % above the usual consumption needs a confirmation.
        4. Customers see and pay their invoices.
        5. Customers change their contact details and report a move.
        6. A map shows outages.
        7. The portal is connected directly to the software of property managers.

        Not decided yet: languages, text messages, access for people without an account.
        """;

    private const string KickOffMeeting = """
        Present: customer care, finance, network operations, IT of the utility, our team.

        ## Decided

        - Customer care owns the requirements and decides when departments disagree.
        - One meeting a week, 45 minutes, always with a test version to look at.
        - Documents are shared as files. The current version is always the one in this project.

        ## Mentioned on the side

        - The call centre loses two people in summer, so it has little time for tests in July and August.
        - Finance changes its bank in spring. The payment gateway may change with it.
        - The map server is ten years old. Network operations are not sure whether it can answer requests from outside.

        ## Next steps

        - [x] Send the list of contacts
        - [ ] Access to the test environment of the billing system
        - [ ] Numbers of the last reading campaign
        """;

    private const string BillingInterface = """
        ## Sending readings

        Readings are sent one by one, at most 20 per second. Billing answers at once with a number, and decides within an hour.

        ```json
        { "meter": "WM-104482-07", "value": 1284.6, "readOn": "2026-10-04", "source": "portal" }
        ```

        | Answer | Meaning | What the portal does |
        |--------|---------|----------------------|
        | `accepted` | Used for the next invoice | Shows "accepted" |
        | `refused` | Lower than the last reading, or the meter was replaced | Asks the customer to check the value |
        | `late` | The invoice was already created | Keeps the reading for the next period |

        ## Correcting readings

        A correction is a new reading with the number of the first one in `replaces`. It is possible until the invoice is created.

        ## Reading invoices

        Billing exports new and changed invoices every night at 2:00. The PDF is fetched only when a customer opens it, which takes up to 8 seconds.

        ## Known limits

        - No connection from 1:30 to 3:00, every night.
        - The test environment contains 200 made-up customers and is reset every Monday.
        """;

    private const string Glossary = """
        | Word | Meaning |
        |------|---------|
        | Campaign | The three weeks in October in which most customers send their yearly reading |
        | Customer number | Identifies a contract, not a person. One person can have several |
        | Garden meter | A second meter for water that does not go into the sewer |
        | Late reading | A reading that arrives after the invoice was created |
        | Meter number | Identifies the device. It changes when the meter is replaced |
        | Property manager | A company that looks after the meters of many flats |
        | Reading | The value on the meter on a certain day, in cubic metres |
        | Usual consumption | The average of the last three years, adjusted to the season |
        """;

    private const string Assumptions = """
        ## Assumptions

        1. The billing system does not change during the project.
        2. The utility supplies all texts of the portal, also the translations.
        3. Old accounts can be moved automatically. Only those registered more than once need work by hand.
        4. The payment gateway stays the same.
        5. An external company does the penetration test. Our estimate covers the repairs, not the test.

        ## Open questions

        | Question | Who answers | Affects |
        |----------|-------------|---------|
        | Can the map server answer requests from the internet? | Network operations | Integrations |
        | How long may meter photos be kept? | Data protection officer | Backend development, Architecture |
        | Do property managers need a test file before October? | Customer care | Testing |
        | Who writes the help pages? | Nobody yet | Documentation |

        ## Answered

        - *Do companies register themselves?* Yes, customer care confirms the first account.
        - *Is a native mobile app expected?* No, the portal has to work well in the browser of a phone.
        """;

    private const string TextsInThreeLanguages = """
        | Place | Czech | English | Ukrainian |
        |-------|-------|---------|-----------|
        | Reading accepted | Děkujeme, odečet jsme přijali. | Thank you, we have received your reading. | Дякуємо, ми отримали ваші показники. |
        | Unusual reading | Je hodnota správná? | Is the value correct? | Чи правильне значення? |
        | Planned outage | Plánovaná odstávka vody | Planned water outage | Планове відключення води |

        Test sentence for fonts: Příliš žluťoučký kůň úpěl ďábelské ódy.

        The old form stored texts with markup. The portal must show such texts as they are and never run them, for example `<b>important</b>` or `<script>alert("water")</script>`.
        """;

    private const string CampaignBackground = """
        About 60 % of all readings of the year arrive within three weeks of October.
        If the launch is late, the call centre retypes them by hand for another year.
        """;

    private const string GatewayBackground = """
        Finance changes its bank in spring. They mentioned at the kick-off meeting that the payment gateway may change with it, but nobody has decided anything yet.

        The estimate counts on the current gateway. It covers one redirect to the payment page, one callback with the result, and the nightly comparison of payments with billing.

        What a change would mean:

        - The redirect and the callback have to be written again, because every provider has its own format and its own signature.
        - The states of a payment have to be mapped again. The current gateway knows six, and the portal shows three of them.
        - Refunds work differently with each provider. Some of them send no message when a refund is finished, so the portal would have to ask for it.
        - The tests with real cards have to be repeated, and the test cards of the new provider have to be ordered in advance.
        - Finance has to sign a new contract. The last time this took them eleven weeks.

        What stays the same: the list of invoices, the way a customer chooses what to pay, and the rule that the portal never stores card numbers.

        How we find out: finance expects the decision of the bank at the end of February. The project manager asks about it in every weekly meeting until then.

        If the gateway changes before we start with payments, only the estimate of the integration has to be made again. If it changes later, the finished work is lost and the launch before October is at risk. In that case we suggest launching with the old gateway and changing it after the campaign.
        """;

    private const string PaymentGatewayChange = """
        Finance mentioned the new bank at the kick-off meeting. Nobody has decided yet whether the payment gateway changes with it.

        What would have to be done again:

        - The redirect to the payment page and the callback with the result, because every provider has its own format and signature.
        - The states of a payment. The current gateway knows six, and the portal shows three of them.
        - The nightly comparison of payments with billing.
        - The tests with real cards, and the test cards have to be ordered in advance.

        What stays the same: the list of invoices, the way a customer chooses what to pay, and the rule that the portal never stores card numbers.

        Where the 120 MH come from: we changed a payment gateway in an earlier project, and it took three weeks.

        How we find out: finance expects the decision of the bank at the end of February. The project manager asks about it in every weekly meeting until then.
        """;

    private const string ManagersBackground = """
        Version 1 of the requirements asked for it. It was moved to the second phase.
        Until then, property managers upload a spreadsheet.
        """;

    /// <summary>
    /// Gets the project's documents, in their order.
    /// </summary>
    public static IReadOnlyList<SeedDocument> Documents =>
    [
        new(
            "Project brief",
            "What the utility wants and why. **Read this first.**",
            "Tender documents, part A",
            ProjectBrief),
        new(
            "Requirements v2",
            "Agreed with customer care and finance after two rounds of review. Replaces version 1.",
            "https://files.example.com/portal/requirements-v2.docx, sent by customer care",
            RequirementsV2),
        new(
            "Requirements v1",
            "The first version from the tender. Kept because the offer refers to it.",
            "Attachment of the tender, printed and scanned",
            RequirementsV1)
        {
            State = ProjectDocumentState.Outdated,
        },
        new(
            "Kick-off meeting",
            Origin: "Own notes from the kick-off meeting",
            Content: KickOffMeeting),
        new(
            "Billing interface: how meter readings are sent, corrected or refused, and how invoices are read back",
            "Summary of the 60-page manual, only the parts the portal needs.",
            "https://billing.example.com/docs/interface (needs an account of the utility)",
            BillingInterface),
        new(
            "Glossary",
            "Words the utility uses, and what they mean in this project.",
            Content: Glossary),
        new(
            "Assumptions and open questions",
            "What the estimate relies on. If an assumption turns out to be wrong, the affected work items have to be estimated again.",
            "Our team, updated after every weekly meeting",
            Assumptions),
        new(
            "Texts in three languages",
            "Approved wording of the most important messages in Czech, English and Ukrainian.",
            "Customer care 💧, e-mail with the subject \"Texty na web – příloha č. 3\"",
            TextsInThreeLanguages),
        new("Accessibility statement"),
    ];

    /// <summary>
    /// Gets the boundaries, each type in its order. Their sources are among <see cref="Documents"/>.
    /// </summary>
    public static IReadOnlyList<SeedBoundary> Boundaries =>
    [
        new(BoundaryType.Constraint, "Personal data must be stored within the EU.", Source: "Requirements v2"),
        new(BoundaryType.Constraint, "The portal must be in use before the meter reading campaign in October.", CampaignBackground, "Project brief"),
        new(BoundaryType.Constraint, "Billing accepts readings only one by one, at most 20 per second, and has no connection from 1:30 to 3:00 every night. The portal must therefore keep readings in a queue, send them again after an interruption, and show the customer that a reading is being processed instead of an error. In the campaign the queue must not lose a single reading, and customer care must be able to see how many readings are waiting, which ones were refused and for what reason, without asking the people who run billing.", Source: "Billing interface: how meter readings are sent, corrected or refused, and how invoices are read back"),
        new(BoundaryType.Constraint, "WCAG 2.2, level AA", Source: "Requirements v2"),
        new(BoundaryType.Constraint, "Employees of the utility sign in with their company account, never with a password of the portal.", Source: "Requirements v2"),

        new(BoundaryType.Assumption, "The utility supplies all texts of the portal, also the translations.", Source: "Assumptions and open questions"),
        new(BoundaryType.Assumption, "Old accounts can be moved automatically.", "Only accounts that were registered more than once need work by hand."),
        new(BoundaryType.Assumption, "The payment gateway stays the same during the project.", GatewayBackground, "Kick-off meeting"),
        new(BoundaryType.Assumption, "The map server can answer requests from the internet."),
        new(BoundaryType.Assumption, "An external company does the penetration test.", "Our estimate covers the repairs, not the test."),

        new(BoundaryType.Exclusion, "A direct connection to the software of property managers.", ManagersBackground, "Requirements v1"),
        new(BoundaryType.Exclusion, "A native mobile app."),
        new(BoundaryType.Exclusion, "Calculating or correcting invoices. The billing system stays the source of truth.", Source: "Project brief"),
        new(BoundaryType.Exclusion, "Cleaning up old texts with markup, such as <b>důležité</b> 💧. The portal shows them exactly as they are stored.", Source: "Texts in three languages"),
    ];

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

    /// <summary>
    /// Gets the risks, in their order. What they are linked to is among <see cref="Boundaries"/> and <see cref="Areas"/>.
    /// </summary>
    public static IReadOnlyList<SeedRisk> Risks =>
    [
        new("Because the call centre loses two people in summer, nobody may have time for our tests, which means mistakes are found late."),
        new("Because finance changes its bank in spring, the payment gateway may change too, which means writing the integration again.")
        {
            Description = PaymentGatewayChange,
            Rating = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Moderate),
            ImpactMh = 120,
            Response = RiskResponse.Reduce,
            ResponseNote = "Keep everything that knows the provider in one place, and build payments last.",
            WorkItem = ["Integrations", "Payment gateway"],
            Boundary = "The payment gateway stays the same during the project.",
        },
        new(MapServerRisk)
        {
            Rating = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Minor),
            Response = RiskResponse.Avoid,
            ResponseNote = "Network operations test the server from outside before we start with the outage map.",
            Boundary = "The map server can answer requests from the internet.",
        },
        new("Because we still have no access to the test environment of billing, we may build against its description only, which means a second round of changes.")
        {
            Rating = RiskRating.Create(RiskLikelihood.Likely, RiskImpact.Major),
            Response = RiskResponse.Reduce,
            ResponseNote = "Ask for the access every week. Until then, we test against a copy of the interface that we build ourselves.",
            WorkItem = ["Integrations", "Billing system"],
        },
        new("Because billing accepts readings only one by one, the queue may not empty in time during the campaign, which means a new way of sending them.")
        {
            Rating = RiskRating.Create(RiskLikelihood.Rare, RiskImpact.Severe),
            Response = RiskResponse.Accept,
            WorkItem = ["Integrations", "Billing system"],
        },
        new("Because about 1,900 people registered more than once, the clean-up may take much longer, which means the production migration has to wait.")
        {
            Rating = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major),
            Response = RiskResponse.Transfer,
            ResponseNote = "The utility cleans up the duplicates. We deliver the list and the rules.",
            WorkItem = ["Data migration", "Clean up duplicate accounts"],
        },
        new("Because nobody has started the translations, they may arrive late, which means testing the Ukrainian pages twice.")
        {
            Rating = RiskRating.Create(RiskLikelihood.Likely, RiskImpact.Minor),
            Response = RiskResponse.Accept,
            Boundary = "The utility supplies all texts of the portal, also the translations.",
        },
        new("Because the launch date is fixed, any delay may push us past October, which means the call centre retypes the readings for another year.")
        {
            Rating = RiskRating.Create(RiskLikelihood.Unlikely, RiskImpact.Severe),
            ImpactMh = 0,
            Response = RiskResponse.Reduce,
        },
        new(PhotoRetentionRisk)
        {
            ImpactMh = 40,
        },
        new(SpreadsheetRisk)
        {
            Rating = RiskRating.Create(RiskLikelihood.Unlikely, RiskImpact.Moderate),
        },
        new("Výpadek <b>SMS</b> brány 💧")
        {
            Rating = RiskRating.Create(RiskLikelihood.Rare, RiskImpact.Moderate),
            Response = RiskResponse.Accept,
        },
    ];

    /// <summary>
    /// Gets the modules, in their order. What has them is among <see cref="Areas"/>, <see cref="Risks"/> and <see cref="Boundaries"/>.
    /// </summary>
    public static IReadOnlyList<SeedModule> Modules =>
    [
        new("Online payments", "Paying invoices by card, the result of a payment, a change of the payment method and the daily comparison with billing.")
        {
            WorkItems =
            [
                ["Integrations", "Payment gateway"],
                ["Backend development", "Contracts", "Change of payment method"],
                ["Frontend development", "Pages", "Payment result"],
            ],
            Boundaries = ["The payment gateway stays the same during the project."],
        },
        new("Back office for customer care", BackOfficeModule)
        {
            WorkItems =
            [
                ["Frontend development", "Back office for customer care"],
                ["Architecture", "SSO"],
            ],
            Boundaries = ["Employees of the utility sign in with their company account, never with a password of the portal."],
        },
        new("Meter photos", "Adding a photo of the meter to a reading, and storing it.")
        {
            WorkItems =
            [
                ["Architecture", "Decision: how to store meter photos"],
                ["Backend development", "Meter readings", "Accept a reading", "Store the meter photo"],
            ],
            Risks = [PhotoRetentionRisk],
        },
        new("Bulk readings for property managers", "Sending the readings of many meters at once in a spreadsheet.")
        {
            WorkItems =
            [
                ["UX and UI design", "User research", "Interviews with 3 property managers"],
                ["Backend development", "Meter readings", "Bulk import for property managers"],
            ],
            Risks = [SpreadsheetRisk],
            Boundaries = ["A direct connection to the software of property managers."],
        },
        new("Outage map and notices")
        {
            WorkItems =
            [
                ["Integrations", "Map server"],
                ["Frontend development", "Pages", "Outage map"],
                ["Frontend development", "Pages", "Outage detail"],
                ["Backend development", "Notifications", "E-mail templates", "Planned outage"],
            ],
            Risks = [MapServerRisk],
            Boundaries = ["The map server can answer requests from the internet."],
        },
        new("Shared access for household members", "Inviting other people of a household to an account by e-mail, and ending their access.")
        {
            WorkItems =
            [
                ["Backend development", "Accounts and sign-in", "Shared access for household members"],
                ["Frontend development", "Pages", "Household members"],
            ],
        },
        new("Moving house", "Ending a contract at the old address and starting one at the new address.")
        {
            WorkItems =
            [
                ["Backend development", "Contracts", "Moving house"],
                ["Frontend development", "Pages", "Moving house"],
            ],
        },
        new("Smart water meters that send their readings by radio network", "Receiving readings from meters that send them by themselves."),
    ];

    /// <summary>
    /// Gets the variants, in their order.
    /// </summary>
    public static IReadOnlyList<SeedVariant> Variants { get; } =
    [
        new("Basic portal", ["Meter photos"]),
        new("Portal with payments", ["Online payments", "Back office for customer care", "Meter photos", "Shared access for household members"]),
        new("Complete portal", [.. Modules.Select(e => e.Name)]),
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
                    new("Customer care", "Two sessions: one with call centre staff, one with the branch office.", Estimate: new(8, 12, 24)),
                    new("Finance", Estimate: new(4, 8, 16)),
                    new("Network operations", Estimate: new(4, 8, 16)),
                ],
            },
            new("Map the current meter reading process", "Include the paper card and the phone line. Ask for the numbers of the last campaign.", Estimate: new(16, 24, 48)),
            new("Requirements document", "Reviewed by the utility in two rounds.")
            {
                Children =
                [
                    new("Functional requirements", Estimate: new(40, 64, 120)),
                    new("Non-functional requirements", "Response times, availability, accessibility and data retention.", Estimate: new(16, 24, 48)),
                    new("Glossary", Estimate: new(4, 8, 16)),
                ],
            },
            new("GDPR assessment", GdprAssessment, Estimate: new(16, 32, 80)),
            new("Scope sign-off", Estimate: new(4, 8, 24)),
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
                    new("Interviews with 8 households", Estimate: new(32, 48, 80)),
                    new("Interviews with 3 property managers", "They look after up to 400 meters each, so they need bulk entry.", Estimate: new(12, 16, 40)),
                ],
            },
            new("Wireframes")
            {
                Children =
                [
                    new("Sign-in and registration", Estimate: new(8, 16, 24)),
                    new("Meter reading")
                    {
                        Children =
                        [
                            new("Phone", Estimate: new(8, 16, 32)),
                            new("Desktop"),
                        ],
                    },
                    new("Invoices", Estimate: new(8, 12, 24)),
                ],
            },
            new("Visual design")
            {
                Children =
                [
                    new("Design system", Estimate: new(40, 64, 120)),
                ],
            },
            new("Usability test", Estimate: new(24, 32, 64)),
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
            new("Context and container diagrams", Estimate: new(8, 16, 32)),
            new("Security concept", "Threat model, roles, session handling and audit log.", Estimate: new(16, 32, 64)),
            new("Decision: how to store meter photos", Estimate: new(4, 8, 24)),
            new("SSO", Estimate: new(16, 24, 80)),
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
                    new("Registration with customer number", "The customer number and the number of any past invoice must match.", Estimate: new(24, 40, 80)),
                    new("Sign-in", Estimate: new(16, 24, 64)),
                    new("Password reset", Estimate: new(8, 16, 32)),
                    new("Shared access for household members")
                    {
                        Children =
                        [
                            new("Invite by e-mail", Estimate: new(16, 24, 48)),
                            new("Revoke access", Estimate: new(4, 8, 16)),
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
                                                                    new("Load limits from the yearly table", Estimate: new(4, 8, 24)),
                                                                    new("Let customer care override the limit for a single meter and record who changed it and why", "The override ends with the next accepted reading."),
                                                                ],
                                                            },
                                                        ],
                                                    },
                                                    new("Suspected leak", Estimate: new(8, 24, 120)),
                                                ],
                                            },
                                        ],
                                    },
                                    new("Reject readings lower than the last one", "Except after a meter replacement.", Estimate: new(8, 12, 32)),
                                ],
                            },
                            new("Store the meter photo", Estimate: new(16, 24, 64)),
                        ],
                    },
                    new("Reading history", Estimate: new(16, 24, 48)),
                    new("Bulk import for property managers", BulkImport),
                ],
            },
            new("Invoices", Estimate: new(32, 48, 112))
            {
                Children =
                [
                    new("Invoice list", Estimate: new(16, 24, 48)),
                    new("Download as PDF", Estimate: new(8, 16, 40)),
                ],
            },
            new("Contracts")
            {
                Children =
                [
                    new("Change of contact details", Estimate: new(8, 16, 32)),
                    new("Moving house", "Closes the contract at the old address and opens one at the new address.", Estimate: new(32, 56, 128)),
                    new("Change of payment method", Estimate: new(16, 24, 64)),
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
                            new("Reminder to send a reading", Estimate: new(4, 8, 16)),
                            new("New invoice", Estimate: new(4, 8, 16)),
                            new("Planned outage", Estimate: new(4, 8, 16)),
                        ],
                    },
                    new("Text messages", Estimate: new(16, 32, 72)),
                ],
            },
            new("Audit log", Estimate: new(16, 24, 56)),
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
                    new("Navigation", Estimate: new(8, 16, 32)),
                    new("Error pages", Estimate: new(4, 8, 16)),
                ],
            },
            new("Pages", "One item per page. Loading, empty and error states are part of each.")
            {
                Children =
                [
                    new("Overview", Estimate: new(16, 24, 48)),
                    new("Sign-in", Estimate: new(8, 12, 24)),
                    new("Registration", Estimate: new(16, 24, 48)),
                    new("Password reset", Estimate: new(4, 8, 16)),
                    new("Send a reading", Estimate: new(32, 48, 112)),
                    new("Reading history", "Chart and table. The table is the accessible alternative.", Estimate: new(24, 40, 72)),
                    new("Invoices", Estimate: new(12, 20, 40)),
                    new("Invoice detail", Estimate: new(8, 16, 32)),
                    new("Payment result", Estimate: new(4, 8, 16)),
                    new("Contracts", Estimate: new(8, 16, 32)),
                    new("Moving house", Estimate: new(24, 40, 96)),
                    new("Outage map"),
                    new("Outage detail"),
                    new("Notification settings", Estimate: new(8, 16, 32)),
                    new("Household members", Estimate: new(16, 24, 48)),
                    new("Help and contact", Estimate: new(4, 8, 12)),
                ],
            },
            new("Back office for customer care")
            {
                Children =
                [
                    new("Customer search", Estimate: new(16, 24, 56)),
                    new("Queue of rejected readings")
                    {
                        Children =
                        [
                            new("Filter & sort", Estimate: new(8, 16, 32)),
                            new("Approve or return with a comment", Estimate: new(12, 20, 40)),
                        ],
                    },
                    new("Outage editor"),
                ],
            },
            new("Show customer texts safely, e.g. \"<b>Novák & Sons</b>\"", "A name such as <script>alert('hi')</script> must appear as text.", Estimate: new(4, 8, 16)),
            new("Czech, English and Ukrainian (Українська) texts", "Příliš žluťoučký kůň úpěl ďábelské ódy. Use this sentence to check fonts. 💧", Estimate: new(24, 40, 96)),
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
                    new("Send accepted readings", Estimate: new(24, 40, 96)),
                    new("Receive invoices", "Nightly export at 02:00. Late files must not block the portal.", Estimate: new(32, 56, 144)),
                    new("Retry failed transfers", Estimate: new(8, 16, 48)),
                ],
            },
            new("Customer register")
            {
                Children =
                [
                    new("Read customers and meters", Estimate: new(24, 40, 96)),
                ],
            },
            new("Map server"),
            new("Payment gateway", "Test environment: https://payments.example.com/sandbox")
            {
                Children =
                [
                    new("Start a payment", Estimate: new(8, 16, 40)),
                    new("Process the callback", Estimate: new(16, 24, 72)),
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
            new("Test plan", Estimate: new(8, 16, 32)),
            new("Test data", Estimate: new(16, 24, 64)),
            new("Automated end-to-end tests", "Sign-in, sending a reading and paying an invoice.", Estimate: new(40, 72, 144)),
            new("Performance test", "2,000 people sending a reading within 10 minutes, as on the last day of the campaign.", Estimate: new(24, 40, 80)),
            new("Penetration test", Estimate: new(32, 48, 96)),
            new("Accessibility audit", Estimate: new(16, 24, 48)),
            new("Acceptance testing with the utility", Estimate: new(40, 80, 160)),
            new("Bug fixing", Estimate: new(80, 160, 360)),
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
                    new("Test", Estimate: new(8, 16, 32)),
                    new("Staging", Estimate: new(8, 12, 32)),
                    new("Production", Estimate: new(16, 24, 64)),
                ],
            },
            new("Build and release pipeline", Estimate: new(16, 24, 64)),
            new("Monitoring and alerts", Estimate: new(12, 24, 48)),
            new("Backups")
            {
                Children =
                [
                    new("Restore drill", "A backup counts only after it was restored once.", Estimate: new(4, 8, 24)),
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
            new("Kick-off", Estimate: new(2.25m, 4, 8)),
            new("Weekly status meetings", Estimate: new(96, 96, 96)),
            new("Risk register", Estimate: new(8, 16, 32)),
            new("Bug fixing", "Reserve for coordination of fixes after launch.", Estimate: new(16, 32, 80)),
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
