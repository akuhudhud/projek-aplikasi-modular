public function forRunner(
    Account $runner,
    int $perPage = 25
) {
    if (!$this->isEligibleRunner($runner)) {
        throw new DomainException(
            'Only active and approved Runners may access their tasks.'
        );
    }

    $perPage = max(1, min($perPage, 100));

    return CustomDelivery::query()
        ->where('assigned_runner_account_id', $runner->id)
        ->whereIn('status', [
            CustomDelivery::STATUS_AWARDED,
            CustomDelivery::STATUS_ASSIGNED,
            CustomDelivery::STATUS_TO_PICKUP,
            CustomDelivery::STATUS_ARRIVED_PICKUP,
            CustomDelivery::STATUS_TO_DROP,
            CustomDelivery::STATUS_ARRIVED_DROP,
            CustomDelivery::STATUS_COMPLETED,
        ])
        ->orderByDesc('created_at')
        ->orderBy('custom_delivery_id')
        ->paginate($perPage);
}
