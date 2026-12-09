<?php

use App\Contracts\FileVault;
use App\Models\AuditLog;
use App\Models\InvestigationImage;
use Illuminate\Http\UploadedFile;

function imageDraft(): array
{
    return [
        'title' => 'Hospital equipment bought but never installed',
        'body' => "## What we found\n\nThe ventilators were delivered in crates and left in storage. ".str_repeat('Staff confirmed the machines were unused. ', 4),
        'category' => 'governance-public-administration',
    ];
}

it('stores a re-encoded body image and keeps it private until the report is published', function () {
    $inv = $this->investigator();
    $id = $this->actingAs($inv->user)->postJson('/api/v1/me/investigations', imageDraft())->json('data.id');

    $res = $this->actingAs($inv->user)->post("/api/v1/me/investigations/{$id}/images", ['image' => UploadedFile::fake()->image('photo.jpg', 3000, 2000)])
        ->assertCreated()->assertJsonPath('data.width', 2560)->assertJsonPath('data.height', 1707);
    $url = $res->json('data.url');
    expect($url)->toMatch("#^/api/v1/investigations/{$id}/images/[0-9a-z]{26}$#");
    $image = InvestigationImage::query()->where('public_id', $res->json('data.id'))->firstOrFail();
    expect(app(FileVault::class)->exists($image->path))->toBeTrue()
        ->and(AuditLog::query()->where('action', 'investigation.image_uploaded')->exists())->toBeTrue();

    // Draft: owner and moderators only.
    $this->actingAs($inv->user)->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg')->assertHeader('Cache-Control', 'no-store, private');
    $this->actingAs($this->staff('moderator'))->get($url)->assertOk();
    $this->actingAs($this->investigator()->user)->get($url)->assertNotFound();
    auth()->forgetGuards();
    $this->get($url)->assertNotFound();

    // Published: anyone, cacheable.
    $body = imageDraft()['body']."\n\n![Ventilators in storage]({$url})";
    $this->actingAs($inv->user)->patchJson("/api/v1/me/investigations/{$id}", ['body' => $body])->assertOk();
    $this->actingAs($inv->user)->postJson("/api/v1/me/investigations/{$id}/publish", ['confirmations' => $this->confirmations()])->assertOk();
    $this->approvePublication($id);
    auth()->forgetGuards();
    $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg')->assertHeader('Cache-Control', 'max-age=604800, public');
    expect($this->getJson("/api/v1/investigations/{$id}")->json('data.body'))->toContain("![Ventilators in storage]({$url})")
        ->and($this->getJson("/api/v1/investigations/{$id}")->json('data.summary'))->not->toContain('/api/v1/');
});

it('only serves an image under the report it belongs to', function () {
    $inv = $this->investigator();
    $a = $this->actingAs($inv->user)->postJson('/api/v1/me/investigations', imageDraft())->json('data.id');
    $b = $this->actingAs($inv->user)->postJson('/api/v1/me/investigations', imageDraft())->json('data.id');
    $imageId = $this->actingAs($inv->user)->post("/api/v1/me/investigations/{$a}/images", ['image' => UploadedFile::fake()->image('p.png', 400, 300)])->json('data.id');

    $this->actingAs($inv->user)->get("/api/v1/investigations/{$a}/images/{$imageId}")->assertOk()->assertHeader('Content-Type', 'image/png');
    $this->actingAs($inv->user)->get("/api/v1/investigations/{$b}/images/{$imageId}")->assertNotFound();
    $this->actingAs($inv->user)->get("/api/v1/investigations/{$a}/images/not-a-ulid")->assertNotFound();
});

it('rejects uploads from others, non-images and tiny images', function () {
    $inv = $this->investigator();
    $id = $this->actingAs($inv->user)->postJson('/api/v1/me/investigations', imageDraft())->json('data.id');

    $this->actingAs($this->investigator()->user)->post("/api/v1/me/investigations/{$id}/images", ['image' => UploadedFile::fake()->image('p.jpg', 400, 300)], ['Accept' => 'application/json'])->assertNotFound();
    $this->actingAs($inv->user)->post("/api/v1/me/investigations/{$id}/images", ['image' => UploadedFile::fake()->create('doc.pdf', 20, 'application/pdf')], ['Accept' => 'application/json'])->assertUnprocessable();
    $this->actingAs($inv->user)->post("/api/v1/me/investigations/{$id}/images", ['image' => UploadedFile::fake()->image('t.png', 10, 10)], ['Accept' => 'application/json'])
        ->assertUnprocessable()->assertJsonPath('code', 'image_too_small');
    expect(InvestigationImage::query()->count())->toBe(0);
});

it('shows draft pictures to moderators in the admin panel', function () {
    $inv = $this->investigator();
    $id = $this->actingAs($inv->user)->postJson('/api/v1/me/investigations', imageDraft())->json('data.id');
    $url = $this->actingAs($inv->user)->post("/api/v1/me/investigations/{$id}/images", ['image' => UploadedFile::fake()->image('p.jpg', 400, 300)])->json('data.url');

    $admin = InvestigationImage::forAdmin("Text\n\n![Photo]({$url})");
    expect($admin)->toMatch("#!\\[Photo\\]\\(/admin/report-images/{$id}/[0-9a-z]{26}\\)#");
    preg_match('#\((/admin/[^)]+)\)#', $admin, $m);

    $this->actingAs($this->staff('moderator'))->get($m[1])->assertOk()->assertHeader('Content-Type', 'image/jpeg');
    $this->actingAs($this->investigator()->user)->get($m[1])->assertNotFound();
    auth()->forgetGuards();
    $this->get($m[1])->assertNotFound();
});
