using System.Text.RegularExpressions;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace EnterpriseIT.Infrastructure.Services;

public class QuestPdfService : IPdfService
{
    static QuestPdfService() => QuestPDF.Settings.License = LicenseType.Community;

    private static readonly Dictionary<string, string> TypeLabels = new()
    {
        ["hardware_request"] = "Hardware Request",
        ["software_request"] = "Software Request",
        ["leave_request"]    = "Leave Request",
        ["custom"]           = "Custom",
    };

    public byte[] GenerateFormPdf(Form form)
    {
        var typeLabel = TypeLabels.TryGetValue(form.Type, out var l) ? l : form.Type;
        var bodyText  = ExtractText(form.Payload);

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(2.5f, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10).FontColor(Colors.Grey.Darken4));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Column(inner =>
                        {
                            inner.Item().Text("ENTERPRISE IT SYSTEM")
                                .FontSize(8).FontColor(Colors.Blue.Darken3).Bold().LetterSpacing(0.05f);
                            inner.Item().Text("Form Request").FontSize(18).Bold().FontColor(Colors.Blue.Darken2);
                        });
                        row.ConstantItem(80).AlignRight().AlignMiddle()
                            .Text(form.Status.ToUpper()).FontSize(9).Bold()
                            .FontColor(StatusColor(form.Status));
                    });
                    col.Item().PaddingTop(6).LineHorizontal(1).LineColor(Colors.Blue.Darken2);
                });

                page.Content().PaddingTop(20).Column(col =>
                {
                    // Meta table
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(c => { c.RelativeColumn(1); c.RelativeColumn(2); });
                        MetaRow(table, "Form ID",   form.Id.ToString("D"));
                        MetaRow(table, "Type",      typeLabel);
                        MetaRow(table, "Title",     form.Title);
                        MetaRow(table, "Employee",  form.Employee?.Name ?? "—");
                        MetaRow(table, "Submitted", form.RequestedAt?.ToString("yyyy-MM-dd HH:mm") ?? "—");
                    });

                    col.Item().PaddingTop(20).Text("Form Body").FontSize(11).Bold().FontColor(Colors.Blue.Darken2);
                    col.Item().PaddingTop(4).LineHorizontal(0.5f).LineColor(Colors.Grey.Lighten1);
                    col.Item().PaddingTop(8).Text(bodyText).FontSize(10).LineHeight(1.5f);

                    // Approved by signature
                    if (!string.IsNullOrEmpty(form.ApprovedByName))
                    {
                        col.Item().PaddingTop(40).Column(sig =>
                        {
                            sig.Item().Width(200).LineHorizontal(1).LineColor(Colors.Grey.Darken1);
                            sig.Item().PaddingTop(4)
                                .Text(form.ApprovedByName)
                                .FontSize(18).Italic().FontColor(Colors.Blue.Darken3);
                            sig.Item().Text("Approved by").FontSize(8).FontColor(Colors.Grey.Medium);
                            sig.Item().Text(form.DecidedAt?.ToString("yyyy-MM-dd HH:mm") ?? "").FontSize(8).FontColor(Colors.Grey.Medium);
                        });
                    }
                });

                page.Footer().Row(row =>
                {
                    row.RelativeItem().Text($"Generated {DateTimeOffset.UtcNow:yyyy-MM-dd HH:mm} UTC")
                        .FontSize(8).FontColor(Colors.Grey.Medium);
                    row.RelativeItem().AlignRight().Text(x =>
                    {
                        x.Span("Page ").FontSize(8).FontColor(Colors.Grey.Medium);
                        x.CurrentPageNumber().FontSize(8).FontColor(Colors.Grey.Medium);
                        x.Span(" of ").FontSize(8).FontColor(Colors.Grey.Medium);
                        x.TotalPages().FontSize(8).FontColor(Colors.Grey.Medium);
                    });
                });
            });
        }).GeneratePdf();
    }

    private static void MetaRow(TableDescriptor table, string label, string value)
    {
        table.Cell().Padding(4).Text(label).FontSize(9).FontColor(Colors.Grey.Darken1).Bold();
        table.Cell().Padding(4).Text(value).FontSize(10);
    }

    private static string StatusColor(string status) => status switch
    {
        "Draft"           => Colors.Grey.Darken1,
        "PendingApproval" => Colors.Orange.Darken2,
        "Approved"        => Colors.Green.Darken2,
        "Rejected"        => Colors.Red.Darken2,
        "Completed"       => Colors.Blue.Darken2,
        _                 => Colors.Grey.Darken1,
    };

    private static string ExtractText(string payload)
    {
        try
        {
            var doc = System.Text.Json.JsonDocument.Parse(payload);
            if (doc.RootElement.TryGetProperty("body", out var bodyEl))
            {
                var html = bodyEl.GetString() ?? "";
                // strip HTML tags
                return Regex.Replace(html, "<[^>]+>", " ").Trim();
            }
        }
        catch { /* fall through */ }

        return payload;
    }
}
