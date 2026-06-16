using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IPdfService
{
    byte[] GenerateFormPdf(Form form);
}
