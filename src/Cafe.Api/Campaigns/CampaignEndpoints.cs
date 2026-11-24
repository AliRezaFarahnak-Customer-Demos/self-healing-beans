namespace Cafe.Api.Campaigns;

public sealed record CampaignRequest(bool Active);

public sealed record CampaignResponse(string Campaign, bool Active);

public static class CampaignEndpoints
{
    public static IEndpointRouteBuilder MapCampaignEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/campaigns");

        group.MapGet("/winter", (CampaignState campaign) =>
            new CampaignResponse("winter", campaign.WinterActive));

        group.MapPut("/winter", (CampaignRequest request, CampaignState campaign) =>
        {
            campaign.SetWinter(request.Active);
            return new CampaignResponse("winter", campaign.WinterActive);
        });

        return app;
    }
}
