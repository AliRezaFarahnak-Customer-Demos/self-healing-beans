namespace Cafe.Api.Campaigns;

public sealed class CampaignState
{
    private volatile bool _winterActive;

    public bool WinterActive => _winterActive;

    public string Label => _winterActive ? "winter" : "none";

    public void SetWinter(bool active) => _winterActive = active;
}
