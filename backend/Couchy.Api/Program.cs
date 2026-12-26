using System.Text.Json.Serialization;
using Couchy.Api.Auth;
using Couchy.Api.Data;
using Couchy.Api.Middleware;
using Couchy.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// ----- Database (PostgreSQL through EF Core) -----
builder.Services.AddDbContext<CouchyDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// ----- Application services -----
var jwtSettings = builder.Configuration.GetSection("Jwt").Get<JwtSettings>()
                  ?? throw new InvalidOperationException("The 'Jwt' section is missing from the configuration.");

builder.Services.AddSingleton(jwtSettings);
builder.Services.AddSingleton<JwtService>();
builder.Services.AddSingleton(new LocationFuzzer(jwtSettings.GetKeyBytes()));
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ProfileService>();
builder.Services.AddScoped<PhotoService>();
builder.Services.AddScoped<StayRequestService>();
builder.Services.AddScoped<UserService>();

// ----- Authentication: JWT bearer tokens -----
builder.Services.AddCouchyAuthentication(jwtSettings);

// ----- CORS for the frontend -----
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
                     ?? new[] { "http://localhost:5173" };

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(allowedOrigins)
        .WithMethods("GET", "POST", "PUT", "DELETE", "PATCH")
        .AllowAnyHeader()
        .AllowCredentials());
});

// ----- Controllers and JSON -----
builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        // Enums travel as their names ("CAN_HOST"), not as numbers.
        options.JsonSerializerOptions.Converters.Add(
            new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false));
    });

// ----- Swagger UI (development only) -----
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "Couchy API", Version = "v1" });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the token returned by /api/v1/auth/login"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Creates the tables if the database is empty. EnsureCreated leaves an existing database
// untouched, so SchemaUpdates then adds what was introduced after it was created.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CouchyDbContext>();
    db.Database.EnsureCreated();
    SchemaUpdates.Apply(db);
    PhotoCleanup.Apply(db, app.Logger);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors();
app.UseMiddleware<ExceptionMiddleware>();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
