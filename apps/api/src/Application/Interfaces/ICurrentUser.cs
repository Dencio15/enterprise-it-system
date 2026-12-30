namespace EnterpriseIT.Application.Interfaces;

/// <summary>The signed-in user behind this request. Empty for agents and email links.</summary>
public interface ICurrentUser
{
    Guid? Id { get; }
    bool IsAdmin { get; }
    bool SeesPay { get; }
    bool IsAgent { get; }
}
